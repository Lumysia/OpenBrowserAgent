import { providerDisplayName, modelDisplayName } from "./model-display";
import { catalogProvider, catalogRouteModels } from "./provider-catalog";
import type { ModelConfig, ProviderConfig } from "./types";

export function catalogModelChoices(
  providerId: string,
  config: ProviderConfig,
): ModelConfig[] {
  const entry = catalogProvider(config.catalog);
  if (!entry) return [];
  const provider = providerDisplayName({
    ...config,
    type: entry.type,
    label: config.label || entry.name,
  });
  return catalogRouteModels(entry).map((model) => ({
    id: `${providerId}:${model.id}`,
    name: model.id,
    displayName: modelDisplayName(provider, model.name || model.id),
  }));
}

export function mergeModelChoices(
  catalog: ModelConfig[],
  listed: ModelConfig[],
): ModelConfig[] {
  const names = new Set(listed.map((model) => model.name));
  return [...listed, ...catalog.filter((model) => !names.has(model.name))];
}
