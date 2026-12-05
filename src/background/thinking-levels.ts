import type { Api, Model, ThinkingLevel } from "@earendil-works/pi-ai";
import {
  clampThinkingLevel,
  getSupportedThinkingLevels,
} from "@earendil-works/pi-ai/models";
import { THINKING_LEVELS } from "@earendil-works/pi-ai/providers/model-schema";
import type { ProviderId } from "../shared/providers";
import {
  QUICK_TASK_REASONING,
  REASONING_DEFAULT,
  isThinkingLevel,
  readThinkingLevels,
  type ReasoningEffort,
  type RequestReasoning,
} from "../shared/reasoning";
import { catalogModel } from "./model-catalog";

export type LeveledModel = {
  provider: ProviderId;
  modelName: string;
  thinkingLevels?: readonly ThinkingLevel[];
};

export function withDeclaredLevels(
  model: Model<Api>,
  declared: readonly ThinkingLevel[],
): Model<Api> {
  if (!declared.length) return model;
  return {
    ...model,
    reasoning: true,
    thinkingLevelMap: {
      off: null,
      ...Object.fromEntries(
        THINKING_LEVELS.map((level) => [
          level,
          declared.includes(level) ? level : null,
        ]),
      ),
    },
  };
}

export function levelsModel(
  config: LeveledModel,
  model: Model<Api>,
): Model<Api> | undefined {
  const declared = readThinkingLevels(config.thinkingLevels);
  const known = catalogModel(config.provider, config.modelName);
  if (declared.length) return withDeclaredLevels(known ?? model, declared);
  return known?.reasoning ? known : undefined;
}

export function supportedLevels(model: Model<Api> | undefined) {
  return model ? readThinkingLevels(getSupportedThinkingLevels(model)) : [];
}

export function effectiveReasoning(
  model: Model<Api> | undefined,
  stored: unknown,
): ReasoningEffort {
  if (!model || !isThinkingLevel(stored)) return REASONING_DEFAULT;
  const level = clampThinkingLevel(model, stored);
  return isThinkingLevel(level) ? level : REASONING_DEFAULT;
}

export function chatReasoning(
  config: LeveledModel,
  model: Model<Api>,
  stored: RequestReasoning | undefined,
): RequestReasoning {
  return stored === QUICK_TASK_REASONING
    ? stored
    : effectiveReasoning(levelsModel(config, model), stored);
}
