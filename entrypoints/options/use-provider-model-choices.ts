import { useEffect, useState } from "react";
import { modelChoices } from "../../src/shared/provider-model-choices";
import { listProviderModels } from "../../src/shared/provider-requests";
import { providerType } from "../../src/shared/providers";
import { storage } from "../../src/shared/storage";
import { canonicalJson } from "../../src/shared/sync/codec";
import type { ProviderConfig } from "../../src/shared/types";
import { useSignInState } from "../../src/ui/use-sign-in-state";
import { useStoredState } from "../../src/ui/useStoredState";

const AUTO_FETCH_DELAY_MS = 600;

export function useProviderModelChoices(
  providerId: string,
  draft: ProviderConfig,
) {
  const [lists, setLists] = useStoredState(storage.providerModelLists);
  const signIn = useSignInState(providerId, draft);
  const [fetching, setFetching] = useState(false);
  const signature = canonicalJson([
    draft.type,
    draft.catalog,
    draft.baseUrl,
    draft.signIn,
  ]);
  const cached = lists?.[providerId];
  const listed = cached?.signature === signature ? cached.models : undefined;
  const ready = signIn.id
    ? signIn.signedIn
    : !!draft.apiKey?.trim() || !!providerType(draft.type).keyless;
  const stored = !!lists;

  async function refresh() {
    setFetching(true);
    try {
      const models = await listProviderModels(providerId, draft);
      if (models.length)
        setLists((previous) => ({
          ...previous,
          [providerId]: { signature, models },
        }));
      return models;
    } finally {
      setFetching(false);
    }
  }

  useEffect(() => {
    if (!stored || !ready || listed) return;
    const timer = setTimeout(
      () => void refresh().catch(() => undefined),
      AUTO_FETCH_DELAY_MS,
    );
    return () => clearTimeout(timer);
  }, [stored, ready, signature, draft.apiKey, !!listed]);

  return {
    choices: modelChoices(providerId, draft, listed),
    fetching,
    refresh,
  };
}
