import { ESTIMATED_CHARS_PER_TOKEN } from "../../shared/config";

export const CONTEXT_POLICY = {
  defaultContextWindow: 128_000,
  fallbackOutputTokens: 8_192,
  toolOutputCapTokens: 5_000,
  actSnapshotTokens: 1_500,
  actSnapshotItems: 15,
  readMaxTokens: 5_000,
  skillReadMaxTokens: 20_000,
  protectRecentToolTokens: { ratio: 0.3, max: 40_000 },
  maskBatchTokens: { ratio: 0.2, max: 30_000 },
  compactAtRatio: 0.75,
  keepRecentTokens: { ratio: 0.2, max: 20_000 },
  helperInputRatio: 0.6,
  summaryToolOutputChars: 2_000,
  minMaskChars: 600,
  historyToolOutputTokens: 300,
  historyTurnToolTokens: 4_000,
  outputLabelMaxChars: 300,
  outputLabelPartMaxChars: 80,
  shrinkArgumentChars: 120,
  shrinkArgumentKeepChars: 40,
} as const;

export function windowShare(
  window: number,
  limit: { ratio: number; max: number },
) {
  return Math.min(limit.max, Math.floor(window * limit.ratio));
}

export function tokenChars(tokens: number) {
  return Math.floor(tokens * ESTIMATED_CHARS_PER_TOKEN);
}
