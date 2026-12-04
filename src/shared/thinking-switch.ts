import type { ProviderConfig } from "./types";
import { providerType, type ProviderId } from "./providers";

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

export function hasThinkingSwitch(type: ProviderId) {
  return !!providerType(type).thinkingSwitch;
}

export function providerThinkingSwitch(
  type: ProviderId,
  config: Pick<ProviderConfig, "thinkingSwitch">,
): ThinkingSwitch {
  const value = config.thinkingSwitch;
  return hasThinkingSwitch(type) &&
    value &&
    THINKING_SWITCH_OPTIONS.includes(value)
    ? value
    : THINKING_SWITCH.auto;
}
