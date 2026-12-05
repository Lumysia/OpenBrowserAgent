import type { Messages } from "../shared/i18n";
import { REASONING_DEFAULT, type ReasoningEffort } from "../shared/reasoning";

const LABEL = {
  [REASONING_DEFAULT]: "reasoningEffortDefault",
  minimal: "reasoningEffortMinimal",
  low: "reasoningEffortLow",
  medium: "reasoningEffortMedium",
  high: "reasoningEffortHigh",
  xhigh: "reasoningEffortXhigh",
  max: "reasoningEffortMax",
} as const satisfies Record<ReasoningEffort, keyof Messages["sidepanel"]>;

export function reasoningEffortLabel(t: Messages, effort: ReasoningEffort) {
  return t.sidepanel[LABEL[effort]];
}
