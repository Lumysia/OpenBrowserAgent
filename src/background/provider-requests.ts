import { respondWith, type RuntimeReply } from "../shared/runtime-messages";
import {
  LIST_PROVIDER_MODELS,
  MODEL_REASONING,
  TEST_PROVIDER_MODEL,
  type ListProviderModelsRequest,
  type ModelReasoning,
  type ModelReasoningRequest,
  type ProviderRequest,
  type TestProviderModelRequest,
} from "../shared/provider-requests";
import { chooseChatModel, type ModelChoice } from "../shared/model-choice";
import {
  readReportedLevels,
  recordFailedReport,
  recordReportedLevels,
} from "./reported-levels";
import { REASONING_DEFAULT, readThinkingLevels } from "../shared/reasoning";
import { storage } from "../shared/storage";
import { modelDisplayName, providerDisplayName } from "../shared/model-display";
import { assertProviderConsent } from "../shared/provider-consent";
import { UserError } from "../shared/user-errors";
import {
  MODEL_LIST_MAX_PAGES,
  modelListRequest,
  nextModelListPage,
  parseModelList,
  type ListedModel,
} from "../shared/provider-model-list";
import { providerTypeFromId } from "../shared/provider-instances";
import { providerRequestKey } from "../shared/sign-in/flows";
import {
  catalogModel,
  kindCatalog,
  withCatalogBaseUrl,
} from "../shared/provider-catalog";
import { catalogModelChoices } from "../shared/provider-model-choices";
import { signInModelCatalog } from "../shared/provider-sign-in";
import type { ModelConfig, ProviderConfig } from "../shared/types";
import { assertProviderKey, providerModel } from "./model-resolver";
import { MODEL_CHECK } from "../shared/model-notes";
import { piModel, requestText } from "./pi-provider";
import {
  effectiveReasoning,
  levelsModel,
  supportedLevels,
} from "./thinking-levels";

async function testModel({
  providerId,
  config,
  modelName,
}: TestProviderModelRequest) {
  const model = providerModel({
    providerId,
    provider: config,
    model: { id: `${providerId}:${modelName}`, name: modelName },
  });
  await requestText(model, MODEL_CHECK);
}

const REPORT_TIMEOUT_MS = 15_000;

const refreshing = new Set<string>();

export async function listModels(
  {
    providerId,
    config,
  }: Pick<ListProviderModelsRequest, "providerId" | "config">,
  signal?: AbortSignal,
): Promise<ModelConfig[]> {
  assertProviderConsent(providerId, config);
  if (signInModelCatalog(config))
    return catalogModelChoices(providerId, config);
  const type = providerTypeFromId(providerId, config.type);
  const apiKey = await providerRequestKey(providerId, config);
  const listed = new Map<string, ListedModel>();
  let cursor: Record<string, string> | undefined;
  for (let page = 0; page < MODEL_LIST_MAX_PAGES; page++) {
    const { url, headers } = modelListRequest(
      type,
      { ...withCatalogBaseUrl(config), apiKey },
      cursor,
    );
    const response = await fetch(url, { headers, signal });
    if (!response.ok)
      throw new Error(
        (await response.text()).trim() || `HTTP ${response.status}`,
      );
    const data = await response.json();
    for (const model of parseModelList(type, data))
      if (!listed.has(model.name)) listed.set(model.name, model);
    cursor = nextModelListPage(type, data);
    if (!cursor) break;
  }
  await recordReportedLevels(providerId, config, [...listed.values()]);
  const provider = providerDisplayName({ ...config, type });
  const catalog = config.catalog ?? kindCatalog(type);
  return [...listed.values()].map(({ name, label, contextLength }) => ({
    id: `${providerId}:${name}`,
    name,
    displayName: modelDisplayName(
      provider,
      label || catalogModel(catalog, name)?.name || name,
    ),
    ...(contextLength ? { contextLength } : {}),
  }));
}

async function refreshReport(providerId: string, config: ProviderConfig) {
  if (refreshing.has(providerId)) return;
  refreshing.add(providerId);
  try {
    await assertProviderKey(providerId, config);
    await listModels(
      { providerId, config },
      AbortSignal.timeout(REPORT_TIMEOUT_MS),
    );
  } catch (error) {
    if (!(error instanceof UserError))
      await recordFailedReport(providerId, config);
  } finally {
    refreshing.delete(providerId);
  }
}

async function currentReportedLevels({
  providerId,
  provider,
  model,
}: ModelChoice) {
  if (readThinkingLevels(model.thinkingLevels).length) return undefined;
  const name = model.name || model.id;
  const report = await readReportedLevels(providerId, provider, name);
  if (report.outdated) void refreshReport(providerId, provider);
  return report.levels;
}

async function modelReasoning({
  stored,
  modelIds,
}: ModelReasoningRequest): Promise<ModelReasoning> {
  const [providers, preferences] = await Promise.all([
    storage.provider.get(),
    storage.preferences.get(),
  ]);
  const choice = chooseChatModel(providers, preferences, ...modelIds);
  if (!choice) return { levels: [], effort: REASONING_DEFAULT };
  const config = {
    provider: choice.provider.type || "openai",
    catalog: choice.provider.catalog,
    modelName: choice.model.name || choice.model.id,
    thinkingLevels: choice.model.thinkingLevels,
    reportedLevels: await currentReportedLevels(choice),
  };
  const levelled = levelsModel(
    config,
    piModel({ ...config, apiKey: "", baseUrl: "" }),
  );
  return {
    levels: supportedLevels(levelled),
    effort: effectiveReasoning(levelled, stored),
  };
}

export function handleProviderRequestMessage(
  message: unknown,
  sender: chrome.runtime.MessageSender,
  sendResponse: (reply: RuntimeReply) => void,
) {
  const request = message as Partial<ProviderRequest> | undefined;
  if (
    request?.type !== TEST_PROVIDER_MODEL &&
    request?.type !== LIST_PROVIDER_MODELS &&
    request?.type !== MODEL_REASONING
  )
    return false;
  if (
    sender.id !== chrome.runtime.id ||
    !sender.url?.startsWith(chrome.runtime.getURL(""))
  )
    return false;
  return respondWith<unknown>(
    request.type === TEST_PROVIDER_MODEL
      ? testModel(request as TestProviderModelRequest)
      : request.type === MODEL_REASONING
        ? modelReasoning(request as ModelReasoningRequest)
        : listModels(request as ListProviderModelsRequest),
    sendResponse,
  );
}
