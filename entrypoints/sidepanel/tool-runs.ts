import { isToolPartType, type ChatPart } from "../../src/shared/types";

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
    if (run.length) segments.push({ type: "run", key: run[0].id, parts: run });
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
