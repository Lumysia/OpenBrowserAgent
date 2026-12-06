const MAX_BREAKPOINTS = 4;
const CACHEABLE_BLOCKS = new Set(["text", "tool_result", "image"]);

type Wire = Record<string, unknown>;

export function anchorPromptCache(payload: unknown): unknown {
  if (!isWire(payload) || !Array.isArray(payload.messages)) return payload;
  const messages = payload.messages as Wire[];
  const tail = messages.findLastIndex((message) => marked(message));
  const reply = messages.findLastIndex(
    (message) => message.role === "assistant",
  );
  const anchor = messages.findLastIndex(
    (message, index) =>
      index < reply && ["user", "tool"].includes(String(message.role)),
  );
  if (
    tail < 0 ||
    anchor < 0 ||
    reply > tail ||
    marked(messages[anchor]) ||
    breakpoints(payload, messages) >= MAX_BREAKPOINTS
  )
    return payload;
  const anchored = withBreakpoint(
    messages[anchor],
    marked(messages[tail])!.cache_control,
  );
  if (!anchored) return payload;
  return {
    ...payload,
    messages: messages.map((message, index) =>
      index === anchor ? anchored : message,
    ),
  };
}

function marked(message: Wire) {
  return blocksOf(message).findLast((block) => "cache_control" in block);
}

function blocksOf(message: Wire) {
  return Array.isArray(message.content) ? message.content.filter(isWire) : [];
}

function breakpoints(payload: Wire, messages: Wire[]) {
  return [payload.system, payload.tools, ...messages.map((m) => m.content)]
    .flatMap((carrier) => (Array.isArray(carrier) ? carrier : []))
    .filter((item) => isWire(item) && "cache_control" in item).length;
}

function withBreakpoint(
  message: Wire,
  cacheControl: unknown,
): Wire | undefined {
  if (typeof message.content === "string")
    return message.content
      ? {
          ...message,
          content: [
            {
              type: "text",
              text: message.content,
              cache_control: cacheControl,
            },
          ],
        }
      : undefined;
  if (!Array.isArray(message.content)) return undefined;
  const content = message.content as unknown[];
  const index = content.findLastIndex(
    (block) => isWire(block) && CACHEABLE_BLOCKS.has(String(block.type)),
  );
  if (index < 0) return undefined;
  return {
    ...message,
    content: content.map((block, position) =>
      position === index
        ? { ...(block as Wire), cache_control: cacheControl }
        : block,
    ),
  };
}

function isWire(value: unknown): value is Wire {
  return !!value && typeof value === "object" && !Array.isArray(value);
}
