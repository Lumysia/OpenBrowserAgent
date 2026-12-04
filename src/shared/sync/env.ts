export type StorageArea = {
  get(keys: string | string[] | null): Promise<Record<string, unknown>>;
  set(items: Record<string, unknown>): Promise<void>;
  remove(keys: string | string[]): Promise<void>;
  getBytesInUse?(keys?: string | string[] | null): Promise<number>;
};

export type StoredAttachment = {
  id: string;
  metadata: Record<string, unknown>;
  content: Uint8Array;
};

export type AttachmentStore = {
  get(id: string): Promise<StoredAttachment | undefined>;
  put(record: StoredAttachment): Promise<void>;
  delete(id: string): Promise<void>;
};

export type SyncEnv = {
  local: StorageArea;
  sync: StorageArea;
  attachments: AttachmentStore;
  fetch: typeof fetch;
  now(): number;
  lock<T>(name: string, run: () => Promise<T>): Promise<T>;
  runActive?(chatId: string): boolean;
  removeChatArtifacts?(chatIds: string[]): Promise<void>;
  settleEdits?(): Promise<void>;
};

export async function readKey<T>(area: StorageArea, key: string) {
  return (await area.get(key))[key] as T | undefined;
}
