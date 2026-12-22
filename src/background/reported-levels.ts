import { withCatalogBaseUrl } from "../shared/provider-catalog";
import { providerTypeFromId } from "../shared/provider-instances";
import {
  modelListRequest,
  type ListedModel,
} from "../shared/provider-model-list";
import { signInModelCatalog } from "../shared/provider-sign-in";
import { storage } from "../shared/storage";
import type { ProviderConfig } from "../shared/types";

const REFRESH_AFTER_MS = 24 * 60 * 60 * 1000;

const UNLISTED_REFRESH_AFTER_MS = 60 * 1000;

const RETRY_AFTER_MS = 5 * 60 * 1000;

export async function recordReportedLevels(
  providerId: string,
  config: ProviderConfig,
  listed: ListedModel[],
) {
  const url = listUrl(providerId, config);
  if (!url) return;
  const models = Object.fromEntries(
    listed.map(({ name, reasoningLevels }) => [name, reasoningLevels ?? []]),
  );
  await storage.reportedLevels.update((all) => ({
    ...all,
    [providerId]: { url, fetchedAt: Date.now(), models },
  }));
}

export async function recordFailedReport(
  providerId: string,
  config: ProviderConfig,
) {
  const url = listUrl(providerId, config);
  if (!url) return;
  await storage.reportedLevels.update((all) => ({
    ...all,
    [providerId]: {
      url,
      fetchedAt: Date.now(),
      failed: true,
      models: all[providerId]?.url === url ? all[providerId].models : {},
    },
  }));
}

export async function readReportedLevels(
  providerId: string,
  config: ProviderConfig,
  modelName: string,
) {
  const url = listUrl(providerId, config);
  if (!url) return { levels: undefined, outdated: false };
  const report = (await storage.reportedLevels.get())[providerId];
  if (report?.url !== url) return { levels: undefined, outdated: true };
  const listed = Object.hasOwn(report.models, modelName);
  const keptFor = report.failed
    ? RETRY_AFTER_MS
    : listed
      ? REFRESH_AFTER_MS
      : UNLISTED_REFRESH_AFTER_MS;
  return {
    levels: listed ? report.models[modelName] : undefined,
    outdated: Date.now() - report.fetchedAt > keptFor,
  };
}

function listUrl(providerId: string, config: ProviderConfig) {
  if (signInModelCatalog(config)) return undefined;
  try {
    return modelListRequest(
      providerTypeFromId(providerId, config.type),
      withCatalogBaseUrl(config),
    ).url;
  } catch {
    return undefined;
  }
}
