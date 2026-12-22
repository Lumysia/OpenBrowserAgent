import {
  ChatContentUnavailableError,
  chatContentKey,
  contentFacts,
  loadChatContent,
  saveChatContent,
} from "../../src/shared/chat-storage";
import {
  chatContentSnapshot,
  chatFacts,
  normalizeChatContent,
  reconcileChatContent,
} from "../../src/shared/chats";
import {
  CHAT_STREAM_WRITE_DEBOUNCE_MS,
  CHAT_WRITE_DEBOUNCE_MS,
} from "../../src/shared/config";
import type { ChatContent } from "../../src/shared/types";

export type ChatContentEntry =
  | { status: "loading" }
  | { status: "error"; unavailable: boolean }
  | { status: "ready"; content: ChatContent };

type Facts = ReturnType<typeof chatFacts>;
type PersistMode = "debounced" | "immediate";

const OWN_WRITE_LIMIT = 4;

export function createChatContentStore(
  onFacts: (chatId: string, facts: Facts) => void,
) {
  const entries = new Map<string, ChatContentEntry>();
  const listeners = new Map<string, Set<() => void>>();
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const ownWrites = new Map<string, string[]>();
  const bases = new Map<string, ChatContent>();
  const writes = new Map<string, Promise<unknown>>();

  function notify(chatId: string) {
    listeners.get(chatId)?.forEach((listener) => listener());
  }

  function setEntry(chatId: string, entry: ChatContentEntry) {
    entries.set(chatId, entry);
    notify(chatId);
  }

  function content(chatId: string) {
    const entry = entries.get(chatId);
    return entry?.status === "ready" ? entry.content : undefined;
  }

  async function persist(chatId: string) {
    clearTimeout(timers.get(chatId));
    timers.delete(chatId);
    const current = content(chatId);
    if (!current) return;
    const snapshots = [
      ...(ownWrites.get(chatId) || []),
      chatContentSnapshot(current),
    ];
    ownWrites.set(chatId, snapshots.slice(-OWN_WRITE_LIMIT));
    const write = saveChatContent(chatId, current, bases.get(chatId));
    writes.set(chatId, write);
    const saved = await write;
    bases.set(chatId, saved.content);
    onFacts(chatId, saved.facts);
  }

  function schedule(chatId: string, mode: PersistMode) {
    clearTimeout(timers.get(chatId));
    if (mode === "immediate") return persist(chatId);
    const delay = chatFacts(content(chatId) ?? { messages: [] }).running
      ? CHAT_STREAM_WRITE_DEBOUNCE_MS
      : CHAT_WRITE_DEBOUNCE_MS;
    timers.set(
      chatId,
      setTimeout(() => {
        persist(chatId).catch((error) =>
          console.warn("Failed to persist chat", error),
        );
      }, delay),
    );
    return Promise.resolve();
  }

  function applyStored(chatId: string, value: unknown) {
    const entry = entries.get(chatId);
    if (!entry) return;
    if (value === undefined) {
      entries.delete(chatId);
      bases.delete(chatId);
      notify(chatId);
      return;
    }
    const incoming = normalizeChatContent(value);
    const snapshot = chatContentSnapshot(incoming);
    const own = ownWrites.get(chatId) || [];
    if (own.includes(snapshot)) {
      ownWrites.set(
        chatId,
        own.filter((item) => item !== snapshot),
      );
      return;
    }
    const next = reconcileChatContent(content(chatId), incoming);
    setEntry(chatId, { status: "ready", content: next });
    onFacts(chatId, contentFacts(next));
  }

  const onStorageChanged = (
    changes: Record<string, chrome.storage.StorageChange>,
    area: string,
  ) => {
    if (area !== "local") return;
    for (const chatId of entries.keys()) {
      const change = changes[chatContentKey(chatId)];
      if (change) applyStored(chatId, change.newValue);
    }
  };

  return {
    get: (chatId: string) => entries.get(chatId),
    content,
    subscribe(chatId: string, listener: () => void) {
      const set = listeners.get(chatId) || new Set();
      set.add(listener);
      listeners.set(chatId, set);
      return () => {
        set.delete(listener);
        if (!set.size) listeners.delete(chatId);
      };
    },
    async load(chatId: string): Promise<ChatContent | undefined> {
      const entry = entries.get(chatId);
      if (entry?.status === "ready") return entry.content;
      if (entry?.status !== "loading") setEntry(chatId, { status: "loading" });
      try {
        const loaded = (await loadChatContent(chatId)) ?? { messages: [] };
        if (entries.get(chatId)?.status !== "loading") return content(chatId);
        bases.set(chatId, loaded);
        setEntry(chatId, { status: "ready", content: loaded });
        return loaded;
      } catch (error) {
        if (entries.get(chatId)?.status === "loading")
          setEntry(chatId, {
            status: "error",
            unavailable: error instanceof ChatContentUnavailableError,
          });
        return undefined;
      }
    },
    set(chatId: string, next: ChatContent, mode: PersistMode = "debounced") {
      if (content(chatId) === next) return Promise.resolve();
      setEntry(chatId, { status: "ready", content: next });
      return schedule(chatId, mode);
    },
    retain(chatIds: ReadonlySet<string>) {
      for (const chatId of [...entries.keys()]) {
        if (chatIds.has(chatId) || listeners.has(chatId)) continue;
        const entry = entries.get(chatId);
        Promise.resolve(
          timers.has(chatId) ? persist(chatId) : writes.get(chatId),
        )
          .catch((error) => console.warn("Failed to persist chat", error))
          .finally(() => {
            if (entries.get(chatId) !== entry || listeners.has(chatId)) return;
            entries.delete(chatId);
            bases.delete(chatId);
            writes.delete(chatId);
          });
      }
    },
    drop(chatIds: Iterable<string>) {
      for (const chatId of chatIds) {
        clearTimeout(timers.get(chatId));
        timers.delete(chatId);
        entries.delete(chatId);
        bases.delete(chatId);
        writes.delete(chatId);
        notify(chatId);
      }
    },
    flushAll() {
      return Promise.all([...timers.keys()].map(persist));
    },
    start() {
      chrome.storage.onChanged.addListener(onStorageChanged);
      return () => chrome.storage.onChanged.removeListener(onStorageChanged);
    },
  };
}

export type ChatContentStore = ReturnType<typeof createChatContentStore>;
