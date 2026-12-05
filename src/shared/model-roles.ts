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
  id: "chat" | "fast" | "translation" | "images";
  models: ProviderModels;
  get: (preferences: Preferences) => string | undefined;
  set: (preferences: Preferences, modelId: string | undefined) => Preferences;
};

export function fastModelId(preferences: Preferences) {
  return (
    preferences.helperModelId ||
    normalizeSmartBarSettings(preferences.smartBar).modelId ||
    undefined
  );
}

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
    id: "fast",
    models: chatModels,
    get: fastModelId,
    set: (preferences, helperModelId) => {
      const smartBar = normalizeSmartBarSettings(preferences.smartBar);
      return {
        ...preferences,
        helperModelId,
        ...(smartBar.modelId ? { smartBar: { ...smartBar, modelId: "" } } : {}),
      };
    },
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
