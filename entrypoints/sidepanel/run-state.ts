import type { Chat, ChatMessage } from "../../src/shared/types";

export type StoppedRuns = ReadonlySet<string>;

function startedWithoutEnd(message: ChatMessage) {
  const metrics = message.metadata?.runMetrics as
    { startedAt?: unknown; endedAt?: unknown } | undefined;
  return (
    message.role === "assistant" &&
    metrics?.startedAt !== undefined &&
    metrics.endedAt === undefined
  );
}

export function messageRunEnded(message: ChatMessage, stopped: boolean) {
  const metrics = message.metadata?.runMetrics as { endedAt?: unknown };
  return stopped || !!metrics?.endedAt;
}

export function resumableAssistantMessage(chat: Chat, stopped: StoppedRuns) {
  return [...chat.messages]
    .reverse()
    .find((message) => startedWithoutEnd(message) && !stopped.has(message.id));
}

export function hasUnfinishedAssistantRun(
  chat: Chat | undefined,
  stopped: StoppedRuns,
) {
  return !!chat?.messages.some(
    (message) => startedWithoutEnd(message) && !stopped.has(message.id),
  );
}
