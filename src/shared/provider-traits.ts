import { catalogProvider } from "./provider-catalog";
import {
  providerApiStyles as kindApiStyles,
  providerBaseUrlOptions,
  providerBaseUrlPlacement as kindBaseUrlPlacement,
  providerType,
  type ProviderBaseUrlPlacement,
} from "./providers";
import type { ProviderConfig } from "./types";

type ProviderKindConfig = Pick<ProviderConfig, "type" | "catalog">;

function kindOf(config: ProviderKindConfig) {
  return config.type || "openai";
}

export function providerBaseUrlPlacement(
  config: ProviderKindConfig,
): ProviderBaseUrlPlacement {
  const entry = catalogProvider(config.catalog);
  if (entry) return entry.baseUrl ? "advanced" : "none";
  return kindBaseUrlPlacement(kindOf(config));
}

export function providerApiStyles(config: ProviderKindConfig) {
  return config.catalog ? [] : kindApiStyles(kindOf(config));
}

export function providerUrlOptions(config: ProviderKindConfig) {
  return config.catalog ? [] : providerBaseUrlOptions(kindOf(config));
}

export function providerDefaultBaseUrl(config: ProviderKindConfig) {
  const entry = catalogProvider(config.catalog);
  return entry ? entry.baseUrl : providerType(kindOf(config)).defaultBaseUrl;
}

export function providerManualModels(config: ProviderKindConfig) {
  return !config.catalog && !!providerType(kindOf(config)).manualModels;
}
