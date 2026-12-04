import { respondWith, type RuntimeReply } from "../shared/runtime-messages";
import {
  LIST_PROVIDER_MODELS,
  TEST_PROVIDER_MODEL,
  type ListProviderModelsRequest,
  type ProviderRequest,
  type TestProviderModelRequest,
} from "../shared/provider-requests";
import { modelDisplayName, providerDisplayName } from "../shared/model-display";
import { assertProviderConsent } from "../shared/provider-consent";
import {
  MODEL_LIST_MAX_PAGES,
  modelListRequest,
  nextModelListPage,
  parseModelList,
  type ListedModel,
} from "../shared/provider-model-list";
import { providerTypeFromId } from "../shared/provider-instances";
import type { ModelConfig } from "../shared/types";
import { providerModel } from "./model-resolver";
import { MODEL_CHECK } from "../shared/model-notes";
import { requestText } from "./pi-provider";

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

export async function listModels({
  providerId,
  config,
}: Pick<ListProviderModelsRequest, "providerId" | "config">): Promise<
  ModelConfig[]
> {
  assertProviderConsent(providerId, config);
  const type = providerTypeFromId(providerId, config.type);
  const listed = new Map<string, ListedModel>();
  let cursor: Record<string, string> | undefined;
  for (let page = 0; page < MODEL_LIST_MAX_PAGES; page++) {
    const { url, headers } = modelListRequest(type, config, cursor);
    const response = await fetch(url, { headers });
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
  const provider = providerDisplayName({ ...config, type });
  return [...listed.values()].map(({ name, label, contextLength }) => ({
    id: `${providerId}:${name}`,
    name,
    displayName: modelDisplayName(provider, label || name),
    ...(contextLength ? { contextLength } : {}),
  }));
}

export function handleProviderRequestMessage(
  message: unknown,
  sender: chrome.runtime.MessageSender,
  sendResponse: (reply: RuntimeReply) => void,
) {
  const request = message as Partial<ProviderRequest> | undefined;
  if (
    request?.type !== TEST_PROVIDER_MODEL &&
    request?.type !== LIST_PROVIDER_MODELS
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
      : listModels(request as ListProviderModelsRequest),
    sendResponse,
  );
}
