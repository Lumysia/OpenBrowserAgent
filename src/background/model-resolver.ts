import type { ProviderModel } from "./pi-provider";
import { readReportedLevels } from "./reported-levels";
import {
  chooseChatModel,
  chooseHelperModel,
  chooseImageModel,
  type ModelChoice,
} from "../shared/model-choice";
import { modelRef } from "../shared/model-limits";
import { readThinkingLevels } from "../shared/reasoning";
import { assertProviderConsent } from "../shared/provider-consent";
import { providerThinkingSwitch } from "../shared/thinking-switch";
import { providerBaseUrl } from "../shared/provider-urls";
import { withCatalogBaseUrl } from "../shared/provider-catalog";
import { providerCredential } from "../shared/sign-in/tokens";
import { storage } from "../shared/storage";
import { NO_SYNC_BACKEND_ID } from "../shared/sync-backends";
import { providerKeyLocked, syncKeysLocked } from "../shared/sync-keys-lock";
import type { ProviderConfig } from "../shared/types";
import { USER_ERROR_CODE, UserError } from "../shared/user-errors";

export function providerModel(choice: ModelChoice): ProviderModel {
  const { providerId, model } = choice;
  const config = withCatalogBaseUrl(choice.provider);
  assertProviderConsent(providerId, config);
  const provider = config.type || "openai";
  return {
    provider,
    catalog: config.catalog,
    providerId,
    signIn: config.signIn,
    apiKey: config.apiKey || "",
    baseUrl: providerBaseUrl(provider, config.baseUrl),
    modelName: model.name || model.id,
    contextLength: model.contextLength,
    thinkingSwitch: providerThinkingSwitch(config),
    thinkingLevels: model.thinkingLevels,
    ref: modelRef(choice),
  };
}

export async function assertProviderKey(
  providerId: string,
  provider: ProviderConfig,
) {
  if (!providerKeyLocked(provider, true)) return;
  const [status, activeBackendId, credential] = await Promise.all([
    storage.syncStatus.get(),
    storage.activeSyncBackendId.get(),
    provider.signIn ? providerCredential(providerId) : undefined,
  ]);
  if (
    providerKeyLocked(
      provider,
      syncKeysLocked(status, activeBackendId !== NO_SYNC_BACKEND_ID),
      !!credential,
    )
  )
    throw new UserError(
      USER_ERROR_CODE.syncKeysLocked,
      "The provider's API key is synced but locked by the sync passphrase.",
    );
}

async function unlockedModel(choice: ModelChoice) {
  await assertProviderKey(choice.providerId, choice.provider);
  return providerModel(choice);
}

async function chatModelFor(choice: ModelChoice): Promise<ProviderModel> {
  const model = await unlockedModel(choice);
  if (readThinkingLevels(model.thinkingLevels).length) return model;
  const { levels } = await readReportedLevels(
    choice.providerId,
    choice.provider,
    model.modelName,
  );
  return { ...model, reportedLevels: levels };
}

export async function resolveModel(...modelIds: Array<string | undefined>) {
  const [providers, preferences] = await Promise.all([
    storage.provider.get(),
    storage.preferences.get(),
  ]);
  const choice = chooseChatModel(providers, preferences, ...modelIds);
  if (choice) return chatModelFor(choice);
  throw new UserError(
    USER_ERROR_CODE.noModel,
    "No model configured. Add an AI provider in Settings.",
  );
}

export async function resolveHelperModel(
  helperModelId: string | undefined,
  chatModel: ProviderModel,
): Promise<ProviderModel> {
  if (!helperModelId) return chatModel;
  const choice = chooseHelperModel(await storage.provider.get(), helperModelId);
  return choice ? chatModelFor(choice) : chatModel;
}

export async function resolveImageModel(modelId?: string) {
  const [providers, preferences] = await Promise.all([
    storage.provider.get(),
    storage.preferences.get(),
  ]);
  const choice = chooseImageModel(providers, preferences, modelId);
  if (choice) return unlockedModel(choice);
  throw new UserError(
    USER_ERROR_CODE.noImageModel,
    "No image model configured. Select a model in Settings.",
  );
}
