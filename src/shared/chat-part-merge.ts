import { isToolPartType, toolStateRank, type ChatPart } from "./types";

type PartTextRule = (earlier: ChatPart, later: ChatPart) => string;

export function mergePart(
  earlier: ChatPart,
  later: ChatPart,
  text: PartTextRule,
): ChatPart {
  if (earlier.type !== later.type) return later;
  const merged = { ...earlier, ...definedFields(later) };
  if (isTextPart(earlier)) return { ...merged, text: text(earlier, later) };
  if (isToolPartType(earlier.type))
    return { ...merged, state: laterToolState(earlier.state, later.state) };
  return merged;
}

export const streamedText: PartTextRule = (earlier, later) =>
  later.append
    ? `${earlier.text || ""}${later.text || ""}`
    : later.text || earlier.text || "";

export const longerText: PartTextRule = (earlier, later) => {
  const a = earlier.text || "";
  const b = later.text || "";
  return a.length > b.length ? a : b;
};

function isTextPart(part: ChatPart) {
  return part.type === "text" || part.type === "reasoning";
}

function laterToolState(
  earlier: ChatPart["state"],
  later: ChatPart["state"],
): ChatPart["state"] {
  if (!later) return earlier;
  return toolStateRank(earlier) > toolStateRank(later) ? earlier : later;
}

function definedFields(part: ChatPart) {
  return Object.fromEntries(
    Object.entries(part).filter(
      ([key, value]) => value !== undefined && key !== "append",
    ),
  ) as Partial<ChatPart>;
}
