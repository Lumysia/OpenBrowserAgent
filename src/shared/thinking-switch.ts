import type { ProviderConfig } from "./types";
import { providerType } from "./providers";

export const THINKING_SWITCH = {
  auto: "auto",
  chatTemplate: "chatTemplate",
  reasoningEffort: "reasoningEffort",
  none: "none",
} as const;

export type ThinkingSwitch =
  (typeof THINKING_SWITCH)[keyof typeof THINKING_SWITCH];

export const THINKING_SWITCH_OPTIONS: ThinkingSwitch[] = [
  THINKING_SWITCH.auto,
  THINKING_SWITCH.chatTemplate,
  THINKING_SWITCH.reasoningEffort,
  THINKING_SWITCH.none,
];

export function hasThinkingSwitch(
  config: Pick<ProviderConfig, "type" | "catalog">,
) {
  return !config.catalog && !!providerType(config.type).thinkingSwitch;
}

export function providerThinkingSwitch(
  config: Pick<ProviderConfig, "type" | "catalog" | "thinkingSwitch">,
): ThinkingSwitch {
  const value = config.thinkingSwitch;
  return hasThinkingSwitch(config) &&
    value &&
    THINKING_SWITCH_OPTIONS.includes(value)
    ? value
    : THINKING_SWITCH.auto;
}
