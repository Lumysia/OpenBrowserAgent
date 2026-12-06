import type { Api, Model, Provider } from "@earendil-works/pi-ai";
import { builtinProviders } from "@earendil-works/pi-ai/providers/all";
import { providerKindOfApi, providerType, type ProviderId } from "./providers";
import { providerEndpoint } from "./provider-urls";

const VENDOR_CLIENT_ONLY_CATALOGS: readonly string[] = ["github-copilot"];

const URL_PLACEHOLDER = /\{[^}]*\}/;

type Route = { api: Api; apiBaseUrl: string };

export type CatalogProvider = Route & {
  id: string;
  name: string;
  type: ProviderId;
  baseUrl?: string;
  host: string;
  models: Model<Api>[];
  pi: Provider;
};

let catalog: CatalogProvider[] | undefined;
const piModels = new Map<string, Model<Api>[]>();

export function piCatalogModels(id: string): Model<Api>[] {
  if (!piModels.has(id))
    piModels.set(
      id,
      (builtinProviders()
        .find((provider) => provider.id === id)
        ?.getModels() ?? []) as Model<Api>[],
    );
  return piModels.get(id)!;
}

export function catalogProviders(): CatalogProvider[] {
  catalog ??= builtinProviders()
    .flatMap((provider) => {
      const entry = catalogEntry(provider);
      return entry ? [entry] : [];
    })
    .sort((a, b) => a.name.localeCompare(b.name));
  return catalog;
}

export function catalogProvider(id: string | undefined) {
  return id ? catalogProviders().find((entry) => entry.id === id) : undefined;
}

export function withCatalogBaseUrl<
  T extends { catalog?: string; baseUrl?: string },
>(config: T): T {
  const entry = catalogProvider(config.catalog);
  return entry && !config.baseUrl?.trim()
    ? { ...config, baseUrl: entry.baseUrl }
    : config;
}

export function catalogModel(
  id: string | undefined,
  modelName: string,
): Model<Api> | undefined {
  return catalogProvider(id)?.models.find((model) => model.id === modelName);
}

export function catalogRouteModels(entry: CatalogProvider) {
  return entry.models.filter(
    (model) =>
      model.api === entry.api &&
      trimSlash(model.baseUrl) === trimSlash(entry.apiBaseUrl),
  );
}

export function catalogTemplate(id: string | undefined) {
  const entry = catalogProvider(id);
  return entry && catalogRouteModels(entry)[0];
}

export function kindCatalog(type: ProviderId) {
  const endpoint = providerEndpoint(type, undefined);
  return endpoint
    ? catalogProviders().find(
        (entry) => providerEndpoint(entry.type, entry.baseUrl) === endpoint,
      )?.id
    : undefined;
}

export function catalogApiBaseUrl(type: ProviderId, baseUrl: string) {
  const path = providerType(type).catalogBasePath;
  const base = trimSlash(baseUrl);
  return path && base.endsWith(path) ? base.slice(0, -path.length) : base;
}

export function catalogBaseUrl(type: ProviderId, apiBaseUrl: string) {
  const kind = providerType(type);
  const base = trimSlash(apiBaseUrl);
  if (kind.sdkEndpoint && trimSlash(kind.sdkEndpoint) === base)
    return undefined;
  return `${base}${kind.catalogBasePath ?? ""}`;
}

export function catalogDefaultsTo(
  id: string | undefined,
  baseUrl: string | undefined,
) {
  const entry = catalogProvider(id);
  return !!entry && trimSlash(baseUrl || "") === trimSlash(entry.baseUrl || "");
}

function catalogEntry(provider: Provider): CatalogProvider | undefined {
  if (VENDOR_CLIENT_ONLY_CATALOGS.includes(provider.id)) return undefined;
  const models = provider.getModels() as Model<Api>[];
  const urls = [provider.baseUrl, ...models.map((model) => model.baseUrl)];
  if (!models.length || urls.some((url) => url && URL_PLACEHOLDER.test(url)))
    return undefined;
  const route = defaultRoute(provider.baseUrl, models);
  const type = route && providerKindOfApi(route.api);
  if (!route || !type) return undefined;
  const baseUrl = catalogBaseUrl(type, route.apiBaseUrl);
  return {
    ...route,
    id: provider.id,
    name: provider.name,
    type,
    baseUrl,
    host: new URL(route.apiBaseUrl).host,
    models,
    pi: provider,
  };
}

function defaultRoute(
  providerBaseUrl: string | undefined,
  models: Model<Api>[],
): Route | undefined {
  const routes = new Map<string, Route & { count: number; own: boolean }>();
  for (const model of models) {
    if (!model.baseUrl) continue;
    const key = `${model.api} ${trimSlash(model.baseUrl)}`;
    const route = routes.get(key) ?? {
      api: model.api,
      apiBaseUrl: trimSlash(model.baseUrl),
      count: 0,
      own: trimSlash(model.baseUrl) === trimSlash(providerBaseUrl || ""),
    };
    route.count += 1;
    routes.set(key, route);
  }
  const [best] = [...routes.values()].sort(
    (a, b) => Number(b.own) - Number(a.own) || b.count - a.count,
  );
  return best && { api: best.api, apiBaseUrl: best.apiBaseUrl };
}

function trimSlash(url: string) {
  return url.trim().replace(/\/+$/, "");
}
