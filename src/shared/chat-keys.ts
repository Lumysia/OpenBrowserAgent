import { STORAGE_KEYS } from "./storage-keys";

export function chatContentKey(chatId: string) {
  return `${STORAGE_KEYS.chats}/${chatId}`;
}
