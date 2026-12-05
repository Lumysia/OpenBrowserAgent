import type {
  Api,
  Model,
  OpenAICompletionsCompat,
} from "@earendil-works/pi-ai";
import {
  catalogApiBaseUrl,
  catalogDefaultsTo,
  catalogModel,
  catalogProvider,
  catalogTemplate,
  kindCatalog,
  withCatalogBaseUrl,
} from "../shared/provider-catalog";
import { providerApiBase } from "../shared/provider-urls";
import { providerType, type ProviderId } from "../shared/providers";

export type CatalogRequest = {
  provider: ProviderId;
  catalog?: string;
  baseUrl: string;
  modelName: string;
};

export type ModelRoute = {
  api: Api;
  baseUrl: string;
  known?: Model<Api>;
  template?: Model<Api>;
};

type ThinkingFormat = NonNullable<OpenAICompletionsCompat["thinkingFormat"]>;

export function knownModel(request: Omit<CatalogRequest, "baseUrl">) {
  return catalogModel(
    request.catalog ?? kindCatalog(request.provider),
    request.modelName,
  );
}

export function knownOutputLimit(request: Omit<CatalogRequest, "baseUrl">) {
  return knownModel(request)?.maxTokens || undefined;
}

export function thinkingFormat(
  request: Omit<CatalogRequest, "baseUrl">,
): ThinkingFormat {
  const compat = (knownModel(request) ?? catalogTemplate(request.catalog))
    ?.compat as OpenAICompletionsCompat | undefined;
  return compat?.thinkingFormat ?? "openai";
}

export function modelRoute(given: CatalogRequest): ModelRoute {
  const request = withCatalogBaseUrl(given);
  const { api } = providerType(request.provider);
  const known = knownModel(request);
  const entry = catalogProvider(request.catalog);
  if (!entry)
    return {
      api,
      baseUrl: providerApiBase(request.provider, request.baseUrl),
      known,
    };
  if (catalogDefaultsTo(entry.id, request.baseUrl))
    return known?.baseUrl
      ? { api: known.api, baseUrl: known.baseUrl, known }
      : {
          api: entry.api,
          baseUrl: entry.apiBaseUrl,
          template: catalogTemplate(entry.id),
        };
  return {
    api,
    baseUrl: catalogApiBaseUrl(request.provider, request.baseUrl),
    known,
    template: entry.api === api ? catalogTemplate(entry.id) : undefined,
  };
}
