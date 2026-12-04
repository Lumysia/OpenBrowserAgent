import { DEFAULT_PREFERENCES } from "../../src/shared/default-preferences";
import { chooseChatModel } from "../../src/shared/model-choice";
import { modelChoiceLabel } from "../../src/shared/model-display";
import type { Agent, Preferences, ProviderState } from "../../src/shared/types";

export function chatModelLabel(
  agent: Agent,
  providers: ProviderState | undefined,
  preferences: Preferences | undefined,
) {
  const settings = preferences ?? DEFAULT_PREFERENCES;
  const choice = chooseChatModel(
    providers ?? {},
    settings,
    agent.modelId,
    settings.selectedModelId,
  );
  return choice && modelChoiceLabel(choice);
}
