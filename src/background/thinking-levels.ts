import type {
  Api,
  Model,
  ModelThinkingLevel,
  ThinkingLevel,
} from "@earendil-works/pi-ai";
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
import { knownModel } from "./model-catalog";

export type LeveledModel = {
  provider: ProviderId;
  catalog?: string;
  modelName: string;
  thinkingLevels?: readonly ThinkingLevel[];
  reportedLevels?: readonly ModelThinkingLevel[];
};

export function statedLevels(
  config: Pick<LeveledModel, "thinkingLevels" | "reportedLevels">,
): readonly ModelThinkingLevel[] {
  const declared = readThinkingLevels(config.thinkingLevels);
  return declared.length ? declared : (config.reportedLevels ?? []);
}

export function withStatedLevels(
  model: Model<Api>,
  stated: readonly ModelThinkingLevel[],
): Model<Api> {
  if (!stated.length) return model;
  return {
    ...model,
    reasoning: true,
    thinkingLevelMap: {
      off: stated.includes("off") ? "none" : null,
      ...Object.fromEntries(
        THINKING_LEVELS.map((level) => [
          level,
          stated.includes(level) ? level : null,
        ]),
      ),
    },
  };
}

export function levelsModel(
  config: LeveledModel,
  model: Model<Api>,
): Model<Api> | undefined {
  const stated = statedLevels(config);
  const known = knownModel(config);
  if (stated.length) return withStatedLevels(known ?? model, stated);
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
