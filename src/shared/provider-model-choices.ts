import { providerDisplayName, modelDisplayName } from "./model-display";
import {
  catalogProvider,
  catalogRouteModels,
  piCatalogModels,
} from "./provider-catalog";
import { signInModelCatalog } from "./provider-sign-in";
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
  const signInCatalog = signInModelCatalog(config);
  const models = signInCatalog
    ? piCatalogModels(signInCatalog)
    : catalogRouteModels(entry);
  return models.map((model) => ({
    id: `${providerId}:${model.id}`,
    name: model.id,
    displayName: modelDisplayName(provider, model.name || model.id),
  }));
}

export function modelChoices(
  providerId: string,
  config: ProviderConfig,
  listed: ModelConfig[] | undefined,
): ModelConfig[] {
  return listed?.length ? listed : catalogModelChoices(providerId, config);
}
