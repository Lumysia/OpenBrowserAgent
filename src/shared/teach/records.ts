import { sessionRecord } from "../session-record";
import { STORAGE_KEYS } from "../storage-keys";
import type { TeachSession } from "./types";

export const teachSessions = sessionRecord<Record<string, TeachSession>>(
  STORAGE_KEYS.teachSessions,
  () => ({}),
);

export function sessionOfTab(
  sessions: Record<string, TeachSession>,
  tabId: number | undefined,
) {
  if (tabId === undefined) return undefined;
  return Object.values(sessions).find((session) =>
    session.tabIds.includes(tabId),
  );
}

export type SkillCheckResult = {
  skillId: string;
  passed: boolean;
  divergedAt?: number;
  summary: string;
  at: number;
};

export const skillChecks = sessionRecord<Record<string, SkillCheckResult>>(
  STORAGE_KEYS.skillChecks,
  () => ({}),
);
