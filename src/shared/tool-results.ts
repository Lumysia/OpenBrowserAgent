import {
  CHAT_PART_STATE,
  isToolPartType,
  type ChatPart,
  type ToolModelResult,
  type UploadedAttachment,
} from "./types";

export const TOOL_OUTPUT_SOURCES = "_sources";

type StoredToolImage = {
  imageAttachmentId: string;
  imageAttachmentName: string;
  imageAttachmentType: string;
  imageAttachmentSize: number;
  imageStored: true;
};

export function storedToolImage(
  attachment: Pick<UploadedAttachment, "id" | "name" | "type" | "size">,
): StoredToolImage {
  return {
    imageAttachmentId: attachment.id,
    imageAttachmentName: attachment.name,
    imageAttachmentType: attachment.type,
    imageAttachmentSize: attachment.size,
    imageStored: true,
  };
}

export const TOOL_RESULT_NOTE = {
  stopped: "[No result: the run stopped before this call finished.]",
  missing: "[No result was recorded for this call.]",
  image: "[image]",
} as const;

export function toolModelResult(
  part: ChatPart,
): ToolModelResult & { isError: boolean } {
  const isError = part.state === CHAT_PART_STATE.outputError;
  if (part.result) return { ...part.result, isError };
  const finished = isError || part.state === CHAT_PART_STATE.outputAvailable;
  return {
    text:
      part.error ||
      (finished ? TOOL_RESULT_NOTE.missing : TOOL_RESULT_NOTE.stopped),
    isError: true,
  };
}

export function toolResultText(result: ToolModelResult) {
  return result.image
    ? `${result.text}\n${TOOL_RESULT_NOTE.image}`
    : result.text;
}

export function parseToolResultText(text: string): ToolModelResult {
  const marker = `\n${TOOL_RESULT_NOTE.image}`;
  return text.endsWith(marker)
    ? { text: text.slice(0, -marker.length), image: true }
    : { text };
}

type TurnStep = {
  id?: string;
  reasoning: string;
  text: string;
  calls: ChatPart[];
  parts: ChatPart[];
};

export function turnSteps(parts: ChatPart[]): TurnStep[] {
  const steps: TurnStep[] = [];
  for (const part of parts) {
    if (
      part.type !== "text" &&
      part.type !== "reasoning" &&
      !isToolPartType(part.type)
    )
      continue;
    let step = steps[steps.length - 1];
    const lastCall = step?.calls[step.calls.length - 1];
    const split =
      !step ||
      (part.step && step.id
        ? part.step !== step.id
        : Boolean(
            lastCall &&
            (!isToolPartType(part.type) || part.step !== lastCall.step),
          ));
    if (split) {
      step = { id: part.step, reasoning: "", text: "", calls: [], parts: [] };
      steps.push(step);
    }
    step.id ||= part.step;
    step.parts.push(part);
    if (isToolPartType(part.type)) step.calls.push(part);
    else if (part.type === "text") step.text += part.text || "";
    else if (part.type === "reasoning") step.reasoning += part.text || "";
  }
  return steps;
}
