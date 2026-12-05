import {
  DEFAULT_WORKING_BUDGET_TOKENS,
  ESTIMATED_CHARS_PER_TOKEN,
} from "../../shared/config";

export const CONTEXT_POLICY = {
  defaultContextWindow: 128_000,
  fallbackOutputTokens: 8_192,
  outputCap: {
    windowRatio: 0.04,
    workingRatio: 0.125,
    min: 5_000,
    max: 25_000,
  },
  skillReadMaxTokens: 20_000,
  protectRecentRatio: 0.3,
  maskBatchRatio: 0.2,
  compactAtRatio: 0.75,
  keepRecentRatio: 0.2,
  helperInputRatio: 0.6,
  imagesKept: 3,
  charsPerListedLine: 90,
  charsPerFoundMatch: 580,
  summaryToolOutputChars: 2_000,
  minMaskChars: 600,
  outputLabelMaxChars: 300,
  outputLabelPartMaxChars: 80,
  outputGistChars: 160,
  shrinkArgumentChars: 120,
  shrinkArgumentKeepChars: 40,
} as const;

export type ContextLimits = {
  window: number;
  workingBudget: number;
  outputCapTokens: number;
  outputCapChars: number;
  skillReadChars: number;
  listedLines: number;
  foundMatches: number;
  protectRecentTokens: number;
  maskBatchTokens: number;
  compactAtTokens: number;
  keepRecentTokens: number;
};

export function contextLimits(
  window: number,
  workingBudgetSetting = DEFAULT_WORKING_BUDGET_TOKENS,
): ContextLimits {
  const { outputCap, ...ratios } = CONTEXT_POLICY;
  const workingBudget = Math.min(window, workingBudgetSetting);
  const outputCapTokens = Math.max(
    outputCap.min,
    Math.floor(
      Math.min(
        outputCap.max,
        window * outputCap.windowRatio,
        workingBudget * outputCap.workingRatio,
      ),
    ),
  );
  const outputCapChars = tokenChars(outputCapTokens);
  return {
    window,
    workingBudget,
    outputCapTokens,
    outputCapChars,
    skillReadChars: tokenChars(
      Math.max(CONTEXT_POLICY.skillReadMaxTokens, outputCapTokens),
    ),
    listedLines: Math.floor(outputCapChars / ratios.charsPerListedLine),
    foundMatches: Math.floor(outputCapChars / ratios.charsPerFoundMatch),
    protectRecentTokens: Math.floor(workingBudget * ratios.protectRecentRatio),
    maskBatchTokens: Math.floor(workingBudget * ratios.maskBatchRatio),
    compactAtTokens: Math.floor(workingBudget * ratios.compactAtRatio),
    keepRecentTokens: Math.floor(workingBudget * ratios.keepRecentRatio),
  };
}

export function tokenChars(tokens: number) {
  return Math.floor(tokens * ESTIMATED_CHARS_PER_TOKEN);
}
