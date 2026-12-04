import {
  modelDisplayName,
  parseModelDisplayName,
  providerDisplayName,
} from "../../src/shared/model-display";
import type { ModelConfig, ProviderConfig } from "../../src/shared/types";

export function renameProviderDraft(value: ProviderConfig, label: string) {
  const next = { ...value, label };
  const from = providerDisplayName(value);
  const to = providerDisplayName(next);
  if (from === to) return next;
  return {
    ...next,
    models: value.models?.map((model) => {
      const { provider, label } = parseModelDisplayName(model, from);
      return provider === from
        ? { ...model, displayName: modelDisplayName(to, label) }
        : model;
    }),
  };
}

export function modelWithProviderLabel(
  model: ModelConfig,
  provider: ProviderConfig,
) {
  return {
    ...model,
    displayName: modelDisplayName(
      providerDisplayName(provider),
      parseModelDisplayName(model, providerDisplayName(provider)).label,
    ),
  };
}
