import type { ThinkingLevel } from "@earendil-works/pi-ai";
import type { ReasoningEffort } from "./reasoning";
import { sendRuntimeRequest } from "./runtime-messages";
import type { ModelConfig, ProviderConfig } from "./types";

export const TEST_PROVIDER_MODEL = "testProviderModel";
export const LIST_PROVIDER_MODELS = "listProviderModels";
export const MODEL_REASONING = "modelReasoning";

export type TestProviderModelRequest = {
  type: typeof TEST_PROVIDER_MODEL;
  providerId: string;
  config: ProviderConfig;
  modelName: string;
};

export type ListProviderModelsRequest = {
  type: typeof LIST_PROVIDER_MODELS;
  providerId: string;
  config: ProviderConfig;
};

export type ModelReasoningRequest = {
  type: typeof MODEL_REASONING;
  stored: ReasoningEffort | undefined;
  modelIds: Array<string | undefined>;
};

export type ModelReasoning = {
  levels: ThinkingLevel[];
  effort: ReasoningEffort;
};

export type ProviderRequest =
  TestProviderModelRequest | ListProviderModelsRequest | ModelReasoningRequest;

export async function testProviderModel(
  providerId: string,
  config: ProviderConfig,
  modelName: string,
) {
  const request: TestProviderModelRequest = {
    type: TEST_PROVIDER_MODEL,
    providerId,
    config,
    modelName,
  };
  await sendRuntimeRequest<void>(request, "Provider test");
}

export function listProviderModels(providerId: string, config: ProviderConfig) {
  const request: ListProviderModelsRequest = {
    type: LIST_PROVIDER_MODELS,
    providerId,
    config,
  };
  return sendRuntimeRequest<ModelConfig[]>(request, "Provider models");
}

export function requestModelReasoning(
  stored: ReasoningEffort | undefined,
  ...modelIds: Array<string | undefined>
): Promise<ModelReasoning> {
  const request: ModelReasoningRequest = {
    type: MODEL_REASONING,
    stored,
    modelIds,
  };
  return sendRuntimeRequest<ModelReasoning>(request, "Model reasoning");
}
