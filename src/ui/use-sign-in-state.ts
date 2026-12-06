import { catalogSignIn } from "../shared/provider-sign-in";
import { credentialRejected } from "../shared/sign-in/tokens";
import { storage } from "../shared/storage";
import { SYNC_GROUPS } from "../shared/storage-keys";
import { NO_SYNC_BACKEND_ID } from "../shared/sync-backends";
import type { ProviderConfig } from "../shared/types";
import { useStoredState } from "./useStoredState";

export function useSignInState(
  providerId: string,
  provider: Pick<ProviderConfig, "catalog" | "signIn">,
) {
  const [credentials] = useStoredState(storage.providerCredentials);
  const [rejected] = useStoredState(storage.rejectedSignIns);
  const id = catalogSignIn(provider.catalog);
  const credential = credentials?.[providerId];
  const signedIn =
    !!id &&
    provider.signIn === id &&
    credential?.signIn === id &&
    !credentialRejected(providerId, credential, rejected ?? {});
  return { id, credential, signedIn };
}

export function useKeysNotSynced() {
  const [activeBackendId] = useStoredState(storage.activeSyncBackendId);
  const [groups] = useStoredState(storage.syncGroups);
  return (
    !!activeBackendId &&
    activeBackendId !== NO_SYNC_BACKEND_ID &&
    !groups?.[SYNC_GROUPS.keys]
  );
}
