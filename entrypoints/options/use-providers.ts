import { useMemo } from "react";
import {
  createProviderConfig,
  normalizeProviderState,
} from "../../src/shared/provider-instances";
import type { ProviderId } from "../../src/shared/providers";
import { storage } from "../../src/shared/storage";
import type { ModelConfig, ProviderConfig } from "../../src/shared/types";
import { useStoredState } from "../../src/ui/useStoredState";

export function useProviders() {
  const [providerState, setProviderState] = useStoredState(storage.provider);
  const [, setPreferences] = useStoredState(storage.preferences);
  const providers = useMemo(
    () => providerState && normalizeProviderState(providerState),
    [providerState],
  );

  function addProvider(type: ProviderId) {
    const provider = createProviderConfig(type, providers || {});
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
