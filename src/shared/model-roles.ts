import {
  chatModels,
  configuredModels,
  imageModels,
  namedModel,
  type ProviderModels,
} from "./model-choice";
import { normalizePageTranslateSettings } from "./page-translate/settings";
import { normalizeSmartBarSettings } from "./smart-bar";
import type { Preferences, ProviderState } from "./types";

export type ModelRole = {
  id: "chat" | "helper" | "smartBar" | "translation" | "images";
  models: ProviderModels;
  get: (preferences: Preferences) => string | undefined;
  set: (preferences: Preferences, modelId: string | undefined) => Preferences;
};

export const MODEL_ROLES: readonly ModelRole[] = [
  {
    id: "chat",
    models: chatModels,
    get: (preferences) => preferences.selectedModelId,
    set: (preferences, selectedModelId) => ({
      ...preferences,
      selectedModelId,
    }),
  },
  {
    id: "helper",
    models: chatModels,
    get: (preferences) => preferences.helperModelId || undefined,
    set: (preferences, helperModelId) => ({ ...preferences, helperModelId }),
  },
  {
    id: "smartBar",
    models: chatModels,
    get: (preferences) =>
      normalizeSmartBarSettings(preferences.smartBar).modelId || undefined,
    set: (preferences, modelId = "") => ({
      ...preferences,
      smartBar: { ...normalizeSmartBarSettings(preferences.smartBar), modelId },
    }),
  },
  {
    id: "translation",
    models: chatModels,
    get: (preferences) =>
      normalizePageTranslateSettings(preferences.pageTranslate).modelId ||
      undefined,
    set: (preferences, modelId = "") => ({
      ...preferences,
      pageTranslate: {
        ...normalizePageTranslateSettings(preferences.pageTranslate),
        modelId,
      },
    }),
  },
  {
    id: "images",
    models: imageModels,
    get: (preferences) => preferences.selectedImageModelId,
    set: (preferences, selectedImageModelId) => ({
      ...preferences,
      selectedImageModelId,
    }),
  },
];

export function roleModels(role: ModelRole, state: ProviderState | undefined) {
  return configuredModels(state, role.models);
}

export function forgetRemovedModels(
  preferences: Preferences,
  previous: ProviderState | undefined,
  next: ProviderState | undefined,
) {
  return MODEL_ROLES.reduce((current, role) => {
    const modelId = role.get(current);
    return namedModel(roleModels(role, previous), modelId) &&
      !namedModel(roleModels(role, next), modelId)
      ? role.set(current, undefined)
      : current;
  }, preferences);
}
