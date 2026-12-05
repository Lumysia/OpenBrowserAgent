import {
  CHAT_PART_STATE,
  toolPartType,
  type AiStreamResponse,
  type ToolModelResult,
} from "../shared/types";

export type ToolPartState =
  (typeof CHAT_PART_STATE)[keyof typeof CHAT_PART_STATE];

export function toolPartEvent(part: {
  toolName: string;
  toolCallId: string;
  state: ToolPartState;
  input: Record<string, unknown>;
  output?: Record<string, unknown>;
  result?: ToolModelResult;
}): AiStreamResponse {
  return {
    type: "chunk",
    chunk: { type: toolPartType(part.toolName), ...part },
  };
}
