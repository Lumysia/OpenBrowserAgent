import { isProviderId, providerType, type ProviderId } from "./providers";
import { sameJson } from "./sync/codec";
import type { ProviderConfig, ProviderState } from "./types";

type LegacyProviderType = {
  type: ProviderId;
  baseUrl?: string;
  catalog?: string;
  label: string;
};

const LEGACY_PROVIDER_TYPES: Record<string, LegacyProviderType> = {
  deepseek: {
    type: "openai",
    catalog: "deepseek",
    label: "DeepSeek",
    baseUrl: "https://api.deepseek.com/v1",
  },
  openrouter: {
    type: "openai",
    catalog: "openrouter",
    label: "OpenRouter",
    baseUrl: "https://openrouter.ai/api/v1",
  },
  glm: {
    type: "openai",
    catalog: "zai",
    label: "Z.ai (Zhipu)",
    baseUrl: "https://api.z.ai/api/paas/v4",
  },
  minimax: {
    type: "openai",
    catalog: "minimax",
    label: "Minimax",
    baseUrl: "https://api.minimax.io/v1",
  },
  aihubmix: {
    type: "openai",
    label: "AIHubMix",
    baseUrl: "https://aihubmix.com/v1",
  },
  aigateway: {
    type: "openai",
    label: "Vercel AI Gateway",
    baseUrl: "https://api.ai-gateway.workers.dev/v1",
  },
  gemini: { type: "gemini", catalog: "google", label: "Gemini" },
};

export function normalizeProviderState(state: ProviderState = {}) {
  return Object.fromEntries(
    Object.entries(state).map(([id, config]) => [
      id,
      normalizeProviderConfig(id, config),
    ]),
  );
}

export function normalizeProviderConfig(id: string, config: ProviderConfig) {
  const current = migrateLegacyType(id, config);
  const type = providerTypeFromId(id, current.type);
  return {
    ...current,
    id,
    type,
    label: current.label || providerType(type).label,
    baseUrl:
      current.baseUrl ||
      (current.catalog ? undefined : providerType(type).defaultBaseUrl),
    imageModels: current.imageModels || [],
  };
}

function migrateLegacyType(id: string, config: ProviderConfig): ProviderConfig {
  const name: string = config.type || id;
  if (config.catalog || !Object.hasOwn(LEGACY_PROVIDER_TYPES, name))
    return config;
  const legacy = LEGACY_PROVIDER_TYPES[name];
  return {
    ...config,
    type: legacy.type,
    catalog: legacy.catalog,
    label: config.label || legacy.label,
    baseUrl: config.baseUrl || legacy.baseUrl,
  };
}

type CatalogDefaults = Pick<ProviderConfig, "catalog" | "label" | "baseUrl">;

export function createProviderConfig(
  type: ProviderId,
  existing: ProviderState,
  catalog?: CatalogDefaults,
) {
  return newProviderConfig(
    uniqueProviderId(catalog?.catalog ?? type, existing),
    type,
    catalog,
  );
}

function newProviderConfig(
  id: string,
  type: ProviderId,
  catalog?: CatalogDefaults,
) {
  return normalizeProviderConfig(id, {
    id,
    type,
    ...(catalog?.catalog ? catalog : {}),
    models: [],
    imageModels: [],
  });
}

export function providerUntouched(id: string, provider: ProviderConfig) {
  const config = normalizeProviderConfig(id, provider);
  const { catalog, label, baseUrl } = config;
  return sameJson(
    setFields(config),
    setFields(newProviderConfig(id, config.type, { catalog, label, baseUrl })),
  );
}

function setFields(config: ProviderConfig) {
  return Object.fromEntries(
    Object.entries(config).filter(
      ([, value]) =>
        value !== undefined &&
        !(typeof value === "string" && !value.trim()) &&
        !(Array.isArray(value) && !value.length),
    ),
  );
}

export function providerTypeFromId(id: string, type?: ProviderId) {
  if (type && isProviderId(type)) return type;
  return isProviderId(id) ? id : "openai";
}

function uniqueProviderId(base: string, existing: ProviderState) {
  if (!existing[base]) return base;
  let index = 2;
  while (existing[`${base}-${index}`]) index += 1;
  return `${base}-${index}`;
}
