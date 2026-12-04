type JsonPrefix =
  { kind: "none" } | { kind: "incomplete" } | { kind: "value"; value: unknown };

const FENCE_OPEN = /^```[\w-]*[^\S\n]*(\n|$)/;
const FENCE = "```json";

export function parseJsonPrefix(input: string): JsonPrefix {
  let text = input.trimStart();
  if (!text) return { kind: "incomplete" };
  const fence = text.match(FENCE_OPEN);
  if (fence) text = text.slice(fence[0].length).trimStart();
  else if (text.startsWith("`"))
    return /^`{1,3}[\w-]*$/.test(text) || FENCE.startsWith(text)
      ? { kind: "incomplete" }
      : { kind: "none" };
  if (!text) return { kind: "incomplete" };
  if (!text.startsWith("{")) return { kind: "none" };
  const end = text.lastIndexOf("}");
  if (end >= 0) {
    try {
      return { kind: "value", value: JSON.parse(text.slice(0, end + 1)) };
    } catch {}
  }
  const closed = closePrefix(text);
  if (closed === undefined) return { kind: "incomplete" };
  try {
    return { kind: "value", value: JSON.parse(closed) };
  } catch {
    return { kind: "incomplete" };
  }
}

type Frame = { close: "}" | "]"; expectKey: boolean };

function closePrefix(text: string) {
  const stack: Frame[] = [];
  let safe: string | undefined;
  const closers = () =>
    stack
      .map((frame) => frame.close)
      .reverse()
      .join("");
  const mark = (end: number) => (safe = text.slice(0, end) + closers());
  let index = 0;
  while (index < text.length) {
    const char = text[index];
    const frame = stack[stack.length - 1];
    if (char === '"') {
      const isKey = !!frame && frame.close === "}" && frame.expectKey;
      index++;
      let lastWhole = index;
      while (index < text.length && text[index] !== '"') {
        const length =
          text[index] !== "\\" ? 1 : text[index + 1] === "u" ? 6 : 2;
        if (index + length > text.length) {
          index = text.length;
          break;
        }
        index += length;
        lastWhole = index;
      }
      if (index >= text.length) {
        if (!isKey && frame) safe = text.slice(0, lastWhole) + '"' + closers();
        return safe;
      }
      index++;
      if (isKey) frame.expectKey = false;
      else mark(index);
      continue;
    }
    if (char === "{" || char === "[") {
      stack.push({ close: char === "{" ? "}" : "]", expectKey: char === "{" });
      index++;
      mark(index);
      continue;
    }
    if (char === "}" || char === "]") {
      stack.pop();
      index++;
      mark(index);
      if (!stack.length) return safe;
      continue;
    }
    if (char === ",") {
      if (frame?.close === "}") frame.expectKey = true;
      index++;
      continue;
    }
    if (/[\s:]/.test(char)) {
      index++;
      continue;
    }
    const literal = text.slice(index).match(/^[^\s,:\]}"]+/)?.[0] ?? char;
    index += literal.length;
    if (index < text.length) mark(index);
  }
  return safe;
}
