import { chatContent, chatMeta, withChatFacts } from "../shared/chats";
import { saveChatContent } from "../shared/chat-storage";
import { streamPartFromChunk } from "../shared/chat-stream-parts";
import {
  appendAssistantPart,
  discardAssistantParts,
  endAssistantRun,
  updateAssistantRunMetrics,
  updateMessageReplay,
} from "../shared/chat-updates";
import type { ReplyFailure } from "../shared/reply-failure";
import type { RunStopReason } from "../shared/run-stop";
import { storage } from "../shared/storage";
import type { AiStreamResponse, Chat, ChatPart } from "../shared/types";
import type { UsageMetrics } from "./run-usage";
import * as sessions from "./stream-sessions";

const PERSIST_INTERVAL_MS = 2_000;

export type RecordedRunEnd = {
  stopReason?: RunStopReason;
  error?: string;
  failure?: ReplyFailure;
};

export async function recordChatRun(
  initial: Chat,
  assistantId: string,
  onPart?: (part: ChatPart) => void,
) {
  let chat = initial;
  let usage: UsageMetrics | undefined;
  let dirty = false;
  await persistChat(chat, true);
  const session = sessions.createStreamSession(chat.id);
  const timer = setInterval(() => {
    if (!dirty) return;
    dirty = false;
    persistChat(chat).catch((error) =>
      console.warn("Failed to store background chat", error),
    );
  }, PERSIST_INTERVAL_MS);
  session.observers.add((event: AiStreamResponse) => {
    if (event.type === "chunk") {
      const { delta, part, discard } = streamPartFromChunk(event.chunk);
      chat = discard
        ? discardAssistantParts(chat, assistantId, discard)
        : appendAssistantPart(chat, { messageId: assistantId, delta, part });
      if (part) onPart?.(part);
      dirty = true;
    } else if (event.type === "metrics") {
      usage = event.metrics;
      chat = updateAssistantRunMetrics(chat, assistantId, event.metrics);
      dirty = true;
    } else if (event.type === "messageReplay") {
      chat = updateMessageReplay(chat, event);
      dirty = true;
    }
  });
  return {
    session,
    usage: () => usage,
    async finish(end: RecordedRunEnd) {
      clearInterval(timer);
      sessions.postToSession(
        session,
        end.error
          ? { type: "error", error: end.error, failure: end.failure }
          : { type: "end", ...end },
      );
      sessions.scheduleSessionCleanup(session);
      chat = endAssistantRun(chat, assistantId, {
        endedAt: Date.now(),
        ...end,
      });
      await persistChat(chat);
      return chat;
    },
  };
}

async function persistChat(chat: Chat, created = false) {
  const { facts } = await saveChatContent(chat.id, chatContent(chat));
  await storage.chats.update((items) => {
    const summary = withChatFacts(chatMeta(chat), facts);
    const listed = items.some((item) => item.id === chat.id);
    const next = listed
      ? items.map((item) => (item.id === chat.id ? summary : item))
      : [...items, summary];
    return created && chat.parentChatId
      ? next.map((item) =>
          item.id === chat.parentChatId
            ? {
                ...item,
                childChatIds: [
                  ...new Set([...(item.childChatIds || []), chat.id]),
                ],
              }
            : item,
        )
      : next;
  });
}
