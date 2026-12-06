import type { ReplyFailure } from "./reply-failure";
import type { ChatMessage, ChatPart, RunMetrics } from "./types";

export const RUN_STOP_REASON = {
  finished: "finished",
  length: "length",
  aborted: "aborted",
  error: "error",
} as const;

export type RunStopReason =
  (typeof RUN_STOP_REASON)[keyof typeof RUN_STOP_REASON];

export type CutReason = Exclude<RunStopReason, "finished">;

export const CHAT_NOTICE_KIND = { error: "error" } as const;

export type ChatNoticeKind =
  (typeof CHAT_NOTICE_KIND)[keyof typeof CHAT_NOTICE_KIND];

export function errorNoticePart(
  text: string,
  failure?: ReplyFailure,
): ChatPart {
  return {
    id: "run-error",
    type: "notice",
    kind: CHAT_NOTICE_KIND.error,
    text,
    ...(failure ? { failure } : {}),
  };
}

function noticeParts(message: ChatMessage, kind: ChatNoticeKind) {
  return (message.parts || []).filter(
    (part) => part.type === "notice" && part.kind === kind,
  );
}

export function replyCutOff(
  message: ChatMessage,
): { reason: CutReason; errors: string[]; failure?: ReplyFailure } | undefined {
  if (message.role !== "assistant") return undefined;
  const reason = (message.metadata?.runMetrics as RunMetrics | undefined)
    ?.stopReason;
  if (!reason || reason === RUN_STOP_REASON.finished) return undefined;
  const notices = noticeParts(message, CHAT_NOTICE_KIND.error);
  const failure = notices.find((part) => part.failure)?.failure;
  return {
    reason,
    errors: notices.map((part) => part.text || "").filter(Boolean),
    ...(failure ? { failure } : {}),
  };
}
