import type { ModelThinkingLevel } from "@earendil-works/pi-ai";
import { readContextLength } from "./model-context";
import { readReasoningLevels } from "./model-reasoning";
import {
  providerAuthHeaders,
  providerModelList,
  providerType,
  type ProviderId,
  type ProviderModelList,
} from "./providers";
import { providerBaseUrl, providerEndpoint } from "./provider-urls";
import type { ProviderConfig } from "./types";
import { USER_ERROR_CODE, UserError } from "./user-errors";
import { recordOf } from "./values";

type ModelListRequest = {
  url: string;
  headers: Record<string, string>;
};

export type ListedModel = {
  name: string;
  label?: string;
  contextLength?: number;
  reasoningLevels?: ModelThinkingLevel[];
};

type ModelRecord = Record<string, unknown>;

type ModelListProtocol = {
  path: string;
  atRoot?: boolean;
  headers?: Record<string, string>;
  parse: (data: unknown) => ListedModel[];
  pageQuery?: Record<string, string>;
  nextPage?: (data: unknown) => Record<string, string> | undefined;
};

type PageCursor = Record<string, string>;

export const MODEL_LIST_MAX_PAGES = 20;

const ANTHROPIC_VERSION = "2023-06-01";

const LISTED_VISIBILITY = "list";

const MODEL_LISTS: Record<ProviderModelList, ModelListProtocol> = {
  openai: {
    path: "/models",
    parse: (data) =>
      entries(data, "data", "models").flatMap((model) => {
        const name =
          text(model, "id") || text(model, "slug") || text(model, "name");
        const visibility = text(model, "visibility");
        const label = text(model, "display_name");
        return name && (!visibility || visibility === LISTED_VISIBILITY)
          ? [
              {
                name,
                ...(label ? { label } : {}),
                contextLength: readContextLength(model),
                ...readReasoningLevels(model),
              },
            ]
          : [];
      }),
  },
  anthropic: {
    path: "/models",
    headers: { "anthropic-version": ANTHROPIC_VERSION },
    pageQuery: { limit: "1000" },
    nextPage: (data) => {
      const { has_more: more, last_id: last } = recordOf(data);
      return more === true && typeof last === "string" && last
        ? { after_id: last }
        : undefined;
    },
    parse: (data) =>
      entries(data, "data", "models").flatMap((model) => {
        const name = text(model, "id") || text(model, "name");
        return name
          ? [
              {
                name,
                label: text(model, "display_name") || name,
                contextLength: readContextLength(model),
                ...readReasoningLevels(model),
              },
            ]
          : [];
      }),
  },
  gemini: {
    path: "/models",
    pageQuery: { pageSize: "1000" },
    nextPage: (data) => {
      const token = recordOf(data).nextPageToken;
      return typeof token === "string" && token
        ? { pageToken: token }
        : undefined;
    },
    parse: (data) =>
      entries(data, "models").flatMap((model) => {
        const name = text(model, "name").replace(/^models\//, "");
        const methods = model.supportedGenerationMethods;
        return name &&
          Array.isArray(methods) &&
          methods.includes("generateContent")
          ? [
              {
                name,
                label: text(model, "displayName") || undefined,
                contextLength: readContextLength(model),
              },
            ]
          : [];
      }),
  },
  ollama: {
    path: "/api/tags",
    atRoot: true,
    parse: (data) =>
      entries(data, "models").flatMap((model) => {
        const name = text(model, "name");
        return name ? [{ name }] : [];
      }),
  },
};

export function modelListRequest(
  type: ProviderId,
  config: Pick<ProviderConfig, "baseUrl" | "apiKey">,
  cursor?: PageCursor,
): ModelListRequest {
  const protocol = MODEL_LISTS[providerModelList(type)];
  const base = protocol.atRoot
    ? providerBaseUrl(type, config.baseUrl)
    : providerEndpoint(type, config.baseUrl);
  if (!base)
    throw new UserError(
      USER_ERROR_CODE.baseUrlRequired,
      "Base URL is required",
    );
  const query = new URLSearchParams({
    ...protocol.pageQuery,
    ...cursor,
  }).toString();
  return {
    url: `${base}${protocol.path}${query ? `?${query}` : ""}`,
    headers: {
      ...protocol.headers,
      ...(providerType(type).keyless
        ? {}
        : providerAuthHeaders(type, config.apiKey)),
    },
  };
}

export function parseModelList(type: ProviderId, data: unknown) {
  return MODEL_LISTS[providerModelList(type)].parse(data);
}

export function nextModelListPage(
  type: ProviderId,
  data: unknown,
): PageCursor | undefined {
  return MODEL_LISTS[providerModelList(type)].nextPage?.(data);
}

function entries(data: unknown, ...keys: string[]): ModelRecord[] {
  if (!data || typeof data !== "object") return [];
  const record = data as ModelRecord;
  const list = keys.map((key) => record[key]).find(Array.isArray) ?? [];
  return list.flatMap((item: unknown) =>
    typeof item === "string"
      ? [{ name: item }]
      : item && typeof item === "object"
        ? [item as ModelRecord]
        : [],
  );
}

function text(model: ModelRecord, key: string) {
  const value = model[key];
  return typeof value === "string" ? value : "";
}
