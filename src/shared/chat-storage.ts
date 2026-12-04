import {
  chatAttachmentIds,
  offloadChatInlineAttachments,
} from "./chat-attachments";
import { chatContentKey } from "./chat-keys";
import {
  chatContent,
  chatFacts,
  joinChat,
  normalizeChatContent,
  withoutChats,
} from "./chats";
import { storageLockName, withLock } from "./locks";
import { storage } from "./storage";
import { getBrowserApi } from "./browser-api";
import { keepStoredForm } from "./stored-form";
import { loadSyncedContent } from "./sync/client";
import { sameJson } from "./sync/codec";
import { mergeChatBodies } from "./sync/merge-content";
import type { Chat, ChatContent } from "./types";

export { chatContentKey };

export class ChatContentUnavailableError extends Error {}

const local = () => getBrowserApi().storage.local;

export async function readLocalChatContent(chatId: string) {
  const key = chatContentKey(chatId);
  const content = (await local().get(key))[key];
  return content === undefined ? undefined : normalizeChatContent(content);
}

export async function loadChatContent(chatId: string) {
  const content = await readLocalChatContent(chatId);
  if (content !== undefined) return content;
  const summary = (await storage.chats.get()).find(
    (chat) => chat.id === chatId,
  );
  if (!summary?.messageCount) return undefined;
  if (await loadSyncedContent("chats", chatId).catch(() => false)) {
    const loaded = await readLocalChatContent(chatId);
    if (loaded !== undefined) return loaded;
  }
  throw new ChatContentUnavailableError(
    `Content of chat ${chatId} is not available.`,
  );
}

export async function readChat(chatId: string): Promise<Chat | undefined> {
  const summary = (await storage.chats.get()).find(
    (chat) => chat.id === chatId,
  );
  if (!summary) return undefined;
  return joinChat(summary, (await loadChatContent(chatId)) ?? { messages: [] });
}

export async function saveChatContent(
  chatId: string,
  value: ChatContent,
  base?: ChatContent,
) {
  let content = await offloadChatInlineAttachments(chatId, value);
  const key = chatContentKey(chatId);
  await withLock(storageLockName(key), async () => {
    const raw = (await local().get(key))[key];
    const stored = raw === undefined ? undefined : normalizeChatContent(raw);
    const from = base && normalizeChatContent(base);
    if (from && stored && !sameJson(stored, from))
      content = chatContent(
        mergeChatBodies(from, content, stored, "mine") as ChatContent,
      );
    const write = keepStoredForm(raw, stored ?? content, content);
    content = normalizeChatContent(write);
    if (raw !== undefined && sameJson(write, raw)) return;
    await local().set({ [key]: write });
  });
  return { content, facts: contentFacts(content) };
}

export function contentFacts(content: ChatContent) {
  return chatFacts(content, [...chatAttachmentIds(content)].sort());
}

export async function deleteChats(chatIds: Iterable<string>) {
  const ids = new Set(chatIds);
  await storage.chats.update((chats) => withoutChats(chats, ids));
}
