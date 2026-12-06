import { useMemo } from "react";
import {
  createProviderConfig,
  normalizeProviderState,
} from "../../src/shared/provider-instances";
import { signOutProvider } from "../../src/shared/sign-in/flows";
import { storage } from "../../src/shared/storage";
import type { ModelConfig, ProviderConfig } from "../../src/shared/types";
import { useStoredState } from "../../src/ui/useStoredState";
import type { ProviderChoice } from "./provider-choices";

export function useProviders() {
  const [providerState, setProviderState] = useStoredState(storage.provider);
  const [, setPreferences] = useStoredState(storage.preferences);
  const providers = useMemo(
    () => providerState && normalizeProviderState(providerState),
    [providerState],
  );

  function addProvider({ type, catalog, label, baseUrl }: ProviderChoice) {
    const provider = createProviderConfig(
      type,
      providers || {},
      catalog ? { catalog, label, baseUrl } : undefined,
    );
    const providerId = provider.id!;
    setProviderState((previous) => ({ [providerId]: provider, ...previous }));
    return providerId;
  }

  function updateProvider(providerId: string, next: ProviderConfig) {
    setProviderState((previous) =>
      previous[providerId] ? { ...previous, [providerId]: next } : previous,
    );
  }

  function deleteProvider(providerId: string) {
    if (providers?.[providerId]?.signIn)
      void signOutProvider(providerId).catch(() => undefined);
    setProviderState((previous) => {
      const { [providerId]: _removed, ...next } = previous;
      return next;
    });
  }

  function modelAdded(model: ModelConfig, replaced: ModelConfig[] = []) {
    setPreferences((previous) => ({
      ...previous,
      selectedModelId:
        !previous.selectedModelId ||
        replaced.some((old) => old.id === previous.selectedModelId)
          ? model.id
          : previous.selectedModelId,
    }));
  }

  return {
    providers,
    addProvider,
    updateProvider,
    deleteProvider,
    modelAdded,
  };
}
