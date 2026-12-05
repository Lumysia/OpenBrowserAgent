export type FrameSlot = { index: number; url: string };

export type Line = { depth: number; text: string; frame?: FrameSlot };

export type SnapshotOptions = {
  mode: "viewport" | "page" | "all";
  itemCap?: number;
  urls?: boolean;
  maxChars?: number;
  textMax?: number;
};

export type SnapshotPart = { lines: Line[]; truncated?: boolean };

const NOT_INCLUDED = " (content not included)";

export function stitchLines(
  lines: Line[],
  contentOf: (slot: FrameSlot) => Line[] | undefined,
): Line[] {
  const stitched: Line[] = [];
  for (const { depth, text, frame } of lines) {
    const content = frame ? contentOf(frame) : undefined;
    if (!frame) stitched.push({ depth, text });
    else if (!content) stitched.push({ depth, text: `${text}${NOT_INCLUDED}` });
    else {
      stitched.push({
        depth,
        text: content.length ? `${text}:` : `${text}: (no visible content)`,
      });
      for (const line of content)
        stitched.push({ depth: depth + 1 + line.depth, text: line.text });
    }
  }
  return stitched;
}

export function renderLines({ lines, truncated }: SnapshotPart) {
  const text = lines
    .map(
      (line) =>
        `${"  ".repeat(line.depth)}${line.text}${line.frame ? NOT_INCLUDED : ""}`,
    )
    .join("\n");
  return truncated
    ? `${text}\n[Snapshot cut at ${text.length} characters: the rest is missing. Use find, or snapshot ref= on a later part.]`
    : text;
}

export function cutLines(part: SnapshotPart, maxChars: number): SnapshotPart {
  let chars = 0;
  const lines: Line[] = [];
  for (const line of part.lines) {
    chars += line.text.length + line.depth * 2 + 3;
    if (chars > maxChars) return { lines, truncated: true };
    lines.push(line);
  }
  return { lines, truncated: part.truncated };
}
