import {
  CONTEXT_POLICY,
  contextLimits,
} from "../src/background/context/policy";

export const testLimits = contextLimits(CONTEXT_POLICY.defaultContextWindow);
