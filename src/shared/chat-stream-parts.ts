import {
  AI_TEXT_CHUNK_TYPE,
  CHAT_PART_STATE,
  isToolPartType,
  toolNameFromPartType,
  toolPartType,
  type ChatPart,
} from "./types";
import { mergePart, streamedText } from "./chat-part-merge";

export function applyPart(parts: ChatPart[] = [], part: ChatPart) {
  const index = parts.findIndex((candidate) => candidate.id === part.id);
  if (index === -1) return [...parts, part];
  return parts.map((candidate, candidateIndex) => {
    if (candidateIndex !== index) return candidate;
    return mergePart(candidate, part, streamedText);
  });
}

export function streamPartFromChunk(chunk: unknown): {
  delta?: string;
  part?: ChatPart;
  discard?: string[];
} {
  if (!chunk || typeof chunk !== "object") return {};
  const maybe = chunk as {
    type?: string;
    id?: string;
    delta?: string;
    toolCallId?: string;
    toolName?: string;
    state?:
      | (typeof CHAT_PART_STATE)["inputStreaming"]
      | (typeof CHAT_PART_STATE)["inputAvailable"]
      | (typeof CHAT_PART_STATE)["outputAvailable"]
      | (typeof CHAT_PART_STATE)["outputError"];
    input?: unknown;
    rawInput?: unknown;
    output?: unknown;
    result?: ChatPart["result"];
    step?: string;
    partType?: string;
    signature?: string;
    redacted?: boolean;
    namespace?: string;
    error?: string;
    text?: string;
    ids?: unknown;
  };
  if (maybe.type === AI_TEXT_CHUNK_TYPE.discardParts)
    return {
      discard: Array.isArray(maybe.ids)
        ? maybe.ids.filter((id): id is string => typeof id === "string")
        : [],
    };
  if (maybe.type === AI_TEXT_CHUNK_TYPE.partReplay) {
    if (!maybe.id || !maybe.partType) return {};
    if (maybe.partType === "reasoning" || maybe.partType === "text")
      return {
        part: {
          id: maybe.id,
          type: maybe.partType,
          text: typeof maybe.text === "string" ? maybe.text : "",
          ...(typeof maybe.step === "string" ? { step: maybe.step } : {}),
          ...(typeof maybe.signature === "string"
            ? { signature: maybe.signature }
            : {}),
          ...(maybe.redacted === true ? { redacted: true } : {}),
        },
      };
    if (isToolPartType(maybe.partType)) {
      const toolName = maybe.toolName || toolNameFromPartType(maybe.partType);
      return {
        part: {
          id: maybe.id,
          type: toolPartType(toolName),
          toolName,
          state: CHAT_PART_STATE.inputStreaming,
          ...(maybe.input !== undefined ? { input: maybe.input } : {}),
          ...(maybe.rawInput !== undefined ? { rawInput: maybe.rawInput } : {}),
          ...(typeof maybe.step === "string" ? { step: maybe.step } : {}),
          ...(typeof maybe.signature === "string"
            ? { signature: maybe.signature }
            : {}),
          ...(typeof maybe.namespace === "string"
            ? { namespace: maybe.namespace }
            : {}),
        },
      };
    }
    return {};
  }
  if (maybe.type === AI_TEXT_CHUNK_TYPE.contextSummary)
    return {
      part: {
        id: maybe.id || crypto.randomUUID(),
        type: "summary",
        text: maybe.text || "",
        ...(maybe.error ? { error: maybe.error } : {}),
        state: CHAT_PART_STATE.done,
      },
    };
  if (
    maybe.type === AI_TEXT_CHUNK_TYPE.textStart ||
    maybe.type === AI_TEXT_CHUNK_TYPE.textNoteStart
  )
    return {
      part: {
        id: maybe.id || crypto.randomUUID(),
        type:
          maybe.type === AI_TEXT_CHUNK_TYPE.textNoteStart
            ? "reasoning"
            : "text",
        text: "",
        ...(typeof maybe.step === "string" ? { step: maybe.step } : {}),
      },
    };
  if (
    maybe.type === AI_TEXT_CHUNK_TYPE.textEnd ||
    maybe.type === AI_TEXT_CHUNK_TYPE.textNoteEnd
  )
    return {};
  if (
    maybe.type === AI_TEXT_CHUNK_TYPE.textDelta ||
    maybe.type === AI_TEXT_CHUNK_TYPE.textNoteDelta
  )
    return {
      delta:
        maybe.type === AI_TEXT_CHUNK_TYPE.textDelta
          ? maybe.delta || ""
          : undefined,
      part: {
        id: maybe.id || crypto.randomUUID(),
        type:
          maybe.type === AI_TEXT_CHUNK_TYPE.textNoteDelta
            ? "reasoning"
            : "text",
        text: maybe.delta || "",
        append: true,
      },
    };
  if (maybe.type && isToolPartType(maybe.type)) {
    const toolName = maybe.toolName || toolNameFromPartType(maybe.type);
    return {
      part: {
        id: maybe.toolCallId || maybe.id || crypto.randomUUID(),
        type: toolPartType(toolName),
        toolName,
        state: maybe.state || CHAT_PART_STATE.inputAvailable,
        input: maybe.input,
        ...(maybe.rawInput !== undefined ? { rawInput: maybe.rawInput } : {}),
        output: maybe.output,
        result: maybe.result,
        step: maybe.step,
        ...(typeof maybe.signature === "string"
          ? { signature: maybe.signature }
          : {}),
        ...(typeof maybe.namespace === "string"
          ? { namespace: maybe.namespace }
          : {}),
        error: maybe.error,
      },
    };
  }
  return {};
}
