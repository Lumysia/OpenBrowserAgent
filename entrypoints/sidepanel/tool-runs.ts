import { isToolPartType, type ChatPart } from "../../src/shared/types";

export const MIN_FOLDED_TOOL_CALLS = 2;

export type AssistantSegment =
  | { type: "part"; part: ChatPart }
  | { type: "run"; key: string; parts: ChatPart[] };

function shown(part: ChatPart) {
  if (part.type === "text" || part.type === "reasoning")
    return !!part.text?.trim();
  if (part.type === "summary") return !!(part.text?.trim() || part.error);
  return isToolPartType(part.type);
}

export function assistantSegments(
  parts: ChatPart[],
  pinned: (part: ChatPart) => boolean,
): AssistantSegment[] {
  const segments: AssistantSegment[] = [];
  let run: ChatPart[] = [];
  const flush = () => {
    const calls = run.filter((part) => isToolPartType(part.type));
    if (calls.length >= MIN_FOLDED_TOOL_CALLS)
      segments.push({ type: "run", key: calls[0].id, parts: run });
    else segments.push(...run.map((part) => ({ type: "part" as const, part })));
    run = [];
  };
  for (const part of parts) {
    if (!shown(part)) continue;
    const quiet =
      part.type === "reasoning" || (isToolPartType(part.type) && !pinned(part));
    if (quiet) {
      run.push(part);
      continue;
    }
    flush();
    segments.push({ type: "part", part });
  }
  flush();
  return segments;
}
