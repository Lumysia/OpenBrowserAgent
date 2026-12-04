import { STORAGE_KEYS } from "../storage-keys";
import { readKey, type StorageArea } from "./env";
import type { Root } from "./root";

export type SyncState = {
  scope: string;
  remote?: { root: Root; etag?: string };
  uploads?: Record<string, number>;
  lastSweepAt?: number;
};

export const SYNC_WARNINGS = {
  unreliableEtags: "unreliable-etags",
  ignoresPreconditions: "ignores-preconditions",
  newerFormat: "newer-format",
  missingContent: "missing-content",
  quota: "quota",
  clonedDevice: "cloned-device",
  recoveredRoot: "recovered-root",
} as const;

export type SyncWarning = (typeof SYNC_WARNINGS)[keyof typeof SYNC_WARNINGS];

export const SYNC_NOTES: SyncWarning[] = [
  SYNC_WARNINGS.ignoresPreconditions,
  SYNC_WARNINGS.clonedDevice,
  SYNC_WARNINGS.recoveredRoot,
];

export type MassDelete = {
  collection: string;
  count: number;
  total: number;
  local?: true;
  keep?: boolean;
};

export type MassDeleteAnswer = {
  collections: string[];
  keep: boolean;
  local?: boolean;
};

export type SyncStatus = {
  running?: boolean;
  lastSyncAt?: number;
  lastCheckAt?: number;
  pausedUntil?: number;
  pauseStatus?: number;
  pendingCount: number;
  error?: string;
  warnings: SyncWarning[];
  warningsAt?: Partial<Record<SyncWarning, number>>;
  massDelete?: MassDelete[];
  keys?: { onServer: boolean; unlocked: boolean };
  backoffLevel?: number;
};

export const DEFAULT_SYNC_STATUS: SyncStatus = {
  pendingCount: 0,
  warnings: [],
};

export const newSyncState = (scope: string): SyncState => ({ scope });

const stateKey = (scope: string) => `${STORAGE_KEYS.syncState}:${scope}`;

export async function loadSyncState(local: StorageArea, scope: string) {
  const stored = await readKey<SyncState>(local, stateKey(scope));
  return stored?.scope === scope ? stored : newSyncState(scope);
}

export const saveSyncState = (local: StorageArea, state: SyncState) =>
  local.set({ [stateKey(state.scope)]: state });

export async function pruneSyncStates(local: StorageArea, keep: string[]) {
  const kept = new Set(keep.map(stateKey));
  const stale = Object.keys(await local.get(null)).filter(
    (key) => key.startsWith(`${STORAGE_KEYS.syncState}:`) && !kept.has(key),
  );
  if (stale.length) await local.remove(stale);
}

export async function loadSyncStatus(local: StorageArea) {
  return {
    ...DEFAULT_SYNC_STATUS,
    ...(await readKey<SyncStatus>(local, STORAGE_KEYS.syncStatus)),
  };
}

export async function updateSyncStatus(
  local: StorageArea,
  patch: Partial<SyncStatus>,
) {
  const next = { ...(await loadSyncStatus(local)), ...patch };
  for (const [key, value] of Object.entries(patch))
    if (value === undefined) delete next[key as keyof SyncStatus];
  await local.set({ [STORAGE_KEYS.syncStatus]: next });
  return next;
}
