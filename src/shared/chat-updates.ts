import type {
  AssistantReplay,
  AssistantStepReplay,
  Chat,
  ChatMessage,
  ChatPart,
  MessageReplay,
  RunMetrics,
} from "./types";
import { extractSourcesFromPart, mergeChatSources } from "./chat-sources";
import { applyPart } from "./chat-stream-parts";
import type { ReplyFailure } from "./reply-failure";
import { errorNoticePart, RUN_STOP_REASON } from "./run-stop";

export function appendAssistantContent(
  chat: Chat,
  messageId: string,
  content: string,
): Chat {
  return {
    ...chat,
    messages: chat.messages.map((message) =>
      message.id === messageId
        ? { ...message, content: message.content + content }
        : message,
    ),
  };
}

export function appendAssistantPart(
  chat: Chat,
  {
    messageId,
    delta,
    part,
    metrics,
  }: {
    messageId: string;
    delta?: string;
    part?: ChatPart;
    metrics?: Partial<RunMetrics>;
  },
): Chat {
  const sources = extractSourcesFromPart(part);
  return {
    ...chat,
    sources: sources.length
      ? mergeChatSources(chat.sources, sources)
      : chat.sources,
    messages: chat.messages.map((message) =>
      message.id === messageId
        ? {
            ...message,
            content: delta ? message.content + delta : message.content,
            parts: part ? applyPart(message.parts, part) : message.parts,
            metadata:
              delta || metrics
                ? mergeRunMetrics(message.metadata, {
                    ...(delta ? deltaRunMetrics(message.metadata, delta) : {}),
                    ...(metrics || {}),
                  })
                : message.metadata,
          }
        : message,
    ),
  };
}

export function discardAssistantParts(
  chat: Chat,
  messageId: string,
  ids: readonly string[],
): Chat {
  const discarded = new Set(ids);
  return {
    ...chat,
    messages: chat.messages.map((message) => {
      if (
        message.id !== messageId ||
        !message.parts?.some((part) => discarded.has(part.id))
      )
        return message;
      const text = message.parts
        .filter((part) => part.type === "text" && discarded.has(part.id))
        .map((part) => part.text || "")
        .join("");
      return {
        ...message,
        content: message.content.endsWith(text)
          ? message.content.slice(0, message.content.length - text.length)
          : message.content,
        parts: message.parts.filter((part) => !discarded.has(part.id)),
      };
    }),
  };
}

export function updateAssistantRunMetrics(
  chat: Chat,
  messageId: string,
  metrics: Partial<RunMetrics>,
): Chat {
  return {
    ...chat,
    messages: chat.messages.map((message) =>
      message.id === messageId
        ? updateMessageRunMetrics(message, metrics)
        : message,
    ),
    ...(metrics.endedAt ? { updatedAt: Date.now() } : {}),
  };
}

export function endAssistantRun(
  chat: Chat,
  messageId: string,
  {
    error,
    failure,
    ...metrics
  }: Partial<RunMetrics> & {
    endedAt: number;
    error?: string;
    failure?: ReplyFailure;
  },
): Chat {
  const ended = updateAssistantRunMetrics(chat, messageId, {
    ...metrics,
    ...(error ? { stopReason: RUN_STOP_REASON.error } : {}),
  });
  if (!error) return ended;
  return {
    ...ended,
    messages: ended.messages.map((message) =>
      message.id === messageId
        ? {
            ...message,
            parts: applyPart(message.parts, errorNoticePart(error, failure)),
          }
        : message,
    ),
  };
}

function updateMessageRunMetrics(
  message: ChatMessage,
  metrics: Partial<RunMetrics>,
) {
  return {
    ...message,
    metadata: mergeRunMetrics(message.metadata, metrics),
  };
}

export function appendQueuedMessages(
  chat: Chat,
  {
    messages,
    assistantMessageId,
    createdAt,
    sequence,
  }: {
    messages: Array<{ id: string; content: string; createdAt: number }>;
    assistantMessageId: string;
    createdAt: number;
    sequence?: number;
  },
): Chat {
  const existingIds = new Set(chat.messages.map((message) => message.id));
  const queuedMessages: ChatMessage[] = messages
    .filter((message) => !existingIds.has(message.id))
    .map((message) => ({
      id: message.id,
      role: "user",
      content: message.content,
      createdAt: message.createdAt,
    }));
  const assistantMessage: ChatMessage | undefined = existingIds.has(
    assistantMessageId,
  )
    ? undefined
    : {
        id: assistantMessageId,
        role: "assistant",
        content: "",
        parts: [],
        createdAt,
        metadata: {
          runMetrics: {
            startedAt: createdAt,
            outputCharacters: 0,
            streamEventIndex: sequence,
          },
        },
      };
  if (!queuedMessages.length && !assistantMessage) return chat;
  return {
    ...chat,
    messages: [
      ...chat.messages,
      ...queuedMessages,
      ...(assistantMessage ? [assistantMessage] : []),
    ],
    updatedAt: Date.now(),
  };
}

function mergeRunMetrics(
  metadata: Record<string, unknown> | undefined,
  metrics: Partial<RunMetrics>,
) {
  const current = (metadata?.runMetrics || {}) as RunMetrics;
  return {
    ...(metadata || {}),
    runMetrics: {
      ...current,
      ...metrics,
      usage: { ...(current.usage || {}), ...(metrics.usage || {}) },
    },
  };
}

export function updateMessageReplay(chat: Chat, update: MessageReplay): Chat {
  let changed = false;
  const messages = chat.messages.map((message) => {
    if (message.id !== update.messageId) return message;
    changed = true;
    const replay = update.assistant
      ? mergeAssistantReplay(
          message.metadata?.replay as AssistantReplay | undefined,
          toAssistantReplay(update.assistant),
        )
      : message.metadata?.replay;
    return {
      ...message,
      metadata: {
        ...(message.metadata || {}),
        ...(update.modelText !== undefined
          ? { modelText: update.modelText }
          : {}),
        ...(replay ? { replay } : {}),
      },
    };
  });
  return changed ? { ...chat, messages } : chat;
}

export function mergeAssistantReplay(
  earlier: AssistantReplay | undefined,
  later: AssistantReplay | undefined,
): AssistantReplay | undefined {
  if (!later) return earlier;
  if (!earlier) return later;
  const steps =
    earlier.steps || later.steps
      ? { ...(earlier.steps || {}), ...(later.steps || {}) }
      : undefined;
  return {
    ...earlier,
    ...later,
    ...(steps ? { steps } : {}),
  };
}

function toAssistantReplay(
  assistant: NonNullable<MessageReplay["assistant"]>,
): AssistantReplay {
  const step: AssistantStepReplay = {
    provider: assistant.provider,
    api: assistant.api,
    model: assistant.model,
    ...(assistant.thinkingLevel !== undefined
      ? { thinkingLevel: assistant.thinkingLevel }
      : {}),
  };
  return {
    provider: assistant.provider,
    api: assistant.api,
    model: assistant.model,
    ...(assistant.step ? { steps: { [assistant.step]: step } } : {}),
  };
}

function deltaRunMetrics(
  metadata: Record<string, unknown> | undefined,
  delta: string,
): Partial<RunMetrics> {
  const current = (metadata?.runMetrics || {}) as RunMetrics;
  const outputCharacters = Number(current.outputCharacters) || 0;
  return {
    firstTokenAt: current.firstTokenAt || Date.now(),
    outputCharacters: outputCharacters + delta.length,
  };
}
