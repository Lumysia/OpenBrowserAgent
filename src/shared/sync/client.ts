import { sendRuntimeRequest } from "../runtime-messages";
import type { SyncBackendConfig } from "../types";
import type { SyncStatus } from "./state";
import type { ServerCheck } from "./transport";

export const SYNC_MESSAGE = {
  page: "sync.page-state",
  now: "sync.now",
  load: "sync.load-content",
  resolveDeletes: "sync.resolve-deletes",
  check: "sync.check",
  reset: "sync.reset",
  passphrase: "sync.passphrase",
} as const;

export type SyncRequest =
  | { type: typeof SYNC_MESSAGE.page; visible: boolean; focused: boolean }
  | { type: typeof SYNC_MESSAGE.now }
  | { type: typeof SYNC_MESSAGE.load; collection: string; id: string }
  | {
      type: typeof SYNC_MESSAGE.resolveDeletes;
      apply: boolean;
      local?: boolean;
    }
  | { type: typeof SYNC_MESSAGE.check; backend: SyncBackendConfig }
  | {
      type: typeof SYNC_MESSAGE.reset;
      remote: boolean;
      keys: string[];
    }
  | { type: typeof SYNC_MESSAGE.passphrase; passphrase: string };

export type PassphraseResult = "set" | "wrong";

type Handler = (request: SyncRequest) => Promise<unknown>;

let localHandler: Handler | undefined;

export function registerSyncHandler(handler: Handler) {
  localHandler = handler;
}

const SYNC_MESSAGE_TYPES = new Set<string>(Object.values(SYNC_MESSAGE));

export function isSyncRequest(message: unknown): message is SyncRequest {
  return (
    !!message &&
    typeof message === "object" &&
    SYNC_MESSAGE_TYPES.has(String((message as { type?: unknown }).type))
  );
}

async function send<T>(request: SyncRequest) {
  if (localHandler) return (await localHandler(request)) as T;
  return sendRuntimeRequest<T>(request, "Sync service");
}

export const syncNow = () => send<SyncStatus>({ type: SYNC_MESSAGE.now });

export const loadSyncedContent = (collection: string, id: string) =>
  send<boolean>({ type: SYNC_MESSAGE.load, collection, id });

export const resolveMassDelete = (apply: boolean, local = false) =>
  send<SyncStatus>({ type: SYNC_MESSAGE.resolveDeletes, apply, local });

export const checkSyncBackend = (backend: SyncBackendConfig) =>
  send<ServerCheck>({ type: SYNC_MESSAGE.check, backend });

export const resetSync = (remote: boolean, keys: string[]) =>
  send<void>({ type: SYNC_MESSAGE.reset, remote, keys });

export const setSyncPassphrase = (passphrase: string) =>
  send<PassphraseResult>({ type: SYNC_MESSAGE.passphrase, passphrase });

export function reportPageState(visible: boolean, focused: boolean) {
  return send<void>({ type: SYNC_MESSAGE.page, visible, focused });
}
