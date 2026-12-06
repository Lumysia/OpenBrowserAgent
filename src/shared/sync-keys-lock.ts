import { providerType } from "./providers";
import type { SyncStatus } from "./sync/state";
import type { ProviderConfig } from "./types";

export function syncKeysLocked(
  status: Pick<SyncStatus, "keys"> | undefined,
  syncOn: boolean,
) {
  return syncOn && !!status?.keys?.onServer && !status.keys.unlocked;
}

export function providerKeyLocked(
  provider: Pick<ProviderConfig, "type" | "apiKey" | "signIn">,
  keysLocked: boolean,
  signedIn = false,
) {
  return (
    keysLocked &&
    !providerType(provider.type).keyless &&
    !provider.apiKey &&
    !(provider.signIn && signedIn)
  );
}
