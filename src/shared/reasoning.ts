import type { ThinkingLevel } from "@earendil-works/pi-ai";
import { THINKING_LEVELS } from "@earendil-works/pi-ai/providers/model-schema";
import { providerType, type ProviderId } from "./providers";

export const REASONING_DEFAULT = "default";

export type ReasoningEffort = typeof REASONING_DEFAULT | ThinkingLevel;

export const QUICK_TASK_REASONING = "quick";

export type RequestReasoning = ReasoningEffort | typeof QUICK_TASK_REASONING;

export function isThinkingLevel(value: unknown): value is ThinkingLevel {
  return THINKING_LEVELS.some((level) => level === value);
}

export function readThinkingLevels(value: unknown): ThinkingLevel[] {
  return Array.isArray(value)
    ? THINKING_LEVELS.filter((level) => value.includes(level))
    : [];
}

export function reasoningRequestParams(
  provider: ProviderId,
  effort: ThinkingLevel | undefined,
): Record<string, unknown> {
  if (!effort) return {};
  switch (providerType(provider).reasoningParam) {
    case "reasoning.effort":
      return { reasoning: { effort } };
    case "reasoning_effort":
      return { reasoning_effort: effort };
    default:
      return {};
  }
}
