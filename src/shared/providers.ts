type ProviderApi =
  | "openai-completions"
  | "openai-responses"
  | "anthropic-messages"
  | "google-generative-ai"
  | "mistral-conversations";

const PROVIDER_APIS = {
  "openai-completions": { authHeader: "authorization", modelList: "openai" },
  "openai-responses": { authHeader: "authorization", modelList: "openai" },
  "anthropic-messages": { authHeader: "x-api-key", modelList: "anthropic" },
  "google-generative-ai": { authHeader: "x-goog-api-key", modelList: "gemini" },
  "mistral-conversations": { authHeader: "authorization", modelList: "openai" },
} as const satisfies Record<
  ProviderApi,
  { authHeader: string; modelList: ProviderModelList }
>;

export type ProviderModelList = "openai" | "anthropic" | "gemini" | "ollama";

export function isProviderApi(api: string): api is ProviderApi {
  return Object.hasOwn(PROVIDER_APIS, api);
}

type ProviderType = {
  label: string;
  legacyLabel?: string;
  api: ProviderApi;
  defaultBaseUrl?: string;
  alternateBaseUrls?: readonly string[];
  sdkEndpoint?: string;
  apiPath?: string;
  catalogBasePath?: string;
  sendsReasoningEffort?: boolean;
  quickReasoningEffort?: boolean;
  thinkingSwitch?: boolean;
  quickTaskConcurrency?: number;
  keyless?: boolean;
  modelList?: ProviderModelList;
  addable?: boolean;
  apiStyleOf?: ProviderId;
  manualModels?: boolean;
  customEndpoint?: boolean;
};

export const PROVIDERS = {
  openai: {
    label: "OpenAI-compatible",
    customEndpoint: true,
    api: "openai-completions",
    defaultBaseUrl: "https://api.openai.com/v1",
    sendsReasoningEffort: true,
    thinkingSwitch: true,
    addable: true,
    manualModels: true,
  },
  "openai-responses": {
    label: "OpenAI Responses-compatible",
    customEndpoint: true,
    legacyLabel: "OpenAI Responses",
    api: "openai-responses",
    defaultBaseUrl: "https://api.openai.com/v1",
    apiStyleOf: "openai",
    manualModels: true,
  },
  anthropic: {
    label: "Anthropic-compatible",
    customEndpoint: true,
    api: "anthropic-messages",
    defaultBaseUrl: "https://api.anthropic.com/v1",
    catalogBasePath: "/v1",
    addable: true,
    manualModels: true,
  },
  ollama: {
    label: "Ollama-compatible",
    customEndpoint: true,
    legacyLabel: "Ollama",
    api: "openai-completions",
    defaultBaseUrl: "http://localhost:11434",
    apiPath: "/v1",
    keyless: true,
    modelList: "ollama",
    quickReasoningEffort: true,
    thinkingSwitch: true,
    quickTaskConcurrency: 2,
    addable: true,
  },
  gemini: {
    label: "Gemini-compatible",
    legacyLabel: "Gemini",
    api: "google-generative-ai",
    sdkEndpoint: "https://generativelanguage.googleapis.com/v1beta",
  },
  mistral: {
    label: "Mistral",
    api: "mistral-conversations",
    catalogBasePath: "/v1",
  },
} as const satisfies Record<
  string,
  Omit<ProviderType, "apiStyleOf"> & {
    apiStyleOf?: string;
  }
>;

export type ProviderId = keyof typeof PROVIDERS;

export const PROVIDER_TYPES = Object.keys(PROVIDERS) as ProviderId[];

export function isProviderId(value: unknown): value is ProviderId {
  return typeof value === "string" && Object.hasOwn(PROVIDERS, value);
}

export function providerType(type: string | undefined): ProviderType {
  return isProviderId(type) ? PROVIDERS[type] : PROVIDERS.openai;
}

export const ADD_PROVIDER_TYPES = PROVIDER_TYPES.filter(
  (type) => providerType(type).addable,
);

export function providerKindOfApi(api: string): ProviderId | undefined {
  return PROVIDER_TYPES.find((type) => providerType(type).api === api);
}

export function providerApiStyles(type: string | undefined): ProviderId[] {
  const base = (providerType(type).apiStyleOf ?? type) as string;
  const styles = PROVIDER_TYPES.filter(
    (id) => id === base || providerType(id).apiStyleOf === base,
  );
  return styles.length > 1 ? styles : [];
}

export function providerBaseUrlOptions(type: string | undefined) {
  const { defaultBaseUrl, alternateBaseUrls } = providerType(type);
  return defaultBaseUrl && alternateBaseUrls
    ? [defaultBaseUrl, ...alternateBaseUrls]
    : [];
}

export type ProviderBaseUrlPlacement = "main" | "advanced" | "none";

export function providerBaseUrlPlacement(
  type: string | undefined,
): ProviderBaseUrlPlacement {
  const { sdkEndpoint, customEndpoint } = providerType(type);
  if (sdkEndpoint && !providerBaseUrlOptions(type).length) return "none";
  return customEndpoint ? "main" : "advanced";
}

export function providerModelList(type: string | undefined) {
  const { api, modelList } = providerType(type);
  return modelList ?? PROVIDER_APIS[api].modelList;
}

export function providerAuthHeader(type: string | undefined) {
  return PROVIDER_APIS[providerType(type).api].authHeader;
}

export function providerAuthHeaders(
  type: string | undefined,
  apiKey: string | undefined,
): Record<string, string> {
  if (!apiKey) return {};
  const header = providerAuthHeader(type);
  return { [header]: header === "authorization" ? `Bearer ${apiKey}` : apiKey };
}
