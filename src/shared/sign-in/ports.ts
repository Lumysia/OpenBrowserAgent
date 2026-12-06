import { storage } from "../storage";
import { SYNC_GROUPS } from "../storage-keys";
import { NO_SYNC_BACKEND_ID } from "../sync-backends";
import { syncKeysLocked } from "../sync-keys-lock";
import { syncNow } from "../sync/client";

export type SignInPorts = {
  sync(force?: boolean): Promise<boolean>;
  wait(ms: number): Promise<void>;
};

const SYNC_TIMEOUT_MS = 5_000;

export async function signInSyncState() {
  const [backendId, groups, status] = await Promise.all([
    storage.activeSyncBackendId.get(),
    storage.syncGroups.get(),
    storage.syncStatus.get(),
  ]);
  const syncOn = backendId !== NO_SYNC_BACKEND_ID;
  return {
    shared: syncOn && groups[SYNC_GROUPS.keys],
    locked: syncKeysLocked(status, syncOn),
    reachable:
      !status.error && !(status.pausedUntil && status.pausedUntil > Date.now()),
  };
}

export const SIGN_IN_PORTS: SignInPorts = {
  async sync(force = false) {
    const state = await signInSyncState();
    if (!state.shared || state.locked) return false;
    if (!state.reachable && !force) return false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        syncNow().catch(() => undefined),
        new Promise((resolve) => {
          timer = setTimeout(resolve, SYNC_TIMEOUT_MS);
        }),
      ]);
    } finally {
      clearTimeout(timer);
    }
    return true;
  },
  wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};
