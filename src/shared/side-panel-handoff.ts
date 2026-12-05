import { getBrowserApi } from "./browser-api";
import { STORAGE_KEYS } from "./storage-keys";

export const SIDE_PANEL_TASK = {
  ask: "ask",
  continue: "continue",
  searchWeb: "searchWeb",
  skill: "skill",
  openChat: "openChat",
  openTasks: "openTasks",
  checkSkill: "checkSkill",
} as const;

export type SidePanelTask =
  (typeof SIDE_PANEL_TASK)[keyof typeof SIDE_PANEL_TASK];

export type SidePanelHandoffRequest =
  | { task: typeof SIDE_PANEL_TASK.ask; text?: string }
  | {
      task: typeof SIDE_PANEL_TASK.continue;
      text: string;
      result: { label: string; text: string };
    }
  | { task: typeof SIDE_PANEL_TASK.searchWeb; text?: string }
  | {
      task: typeof SIDE_PANEL_TASK.skill;
      skill: string;
      text?: string;
      linkUrl?: string;
    }
  | { task: typeof SIDE_PANEL_TASK.openChat; chatId: string }
  | { task: typeof SIDE_PANEL_TASK.openTasks }
  | { task: typeof SIDE_PANEL_TASK.checkSkill; skillId: string };

export type SidePanelHandoff = SidePanelHandoffRequest & {
  id: string;
  windowId?: number;
  tabId?: number;
  pageTitle?: string;
  pageUrl?: string;
  createdAt: number;
};

export const SIDE_PANEL_HANDOFF_TTL_MS = 60_000;

export function sidePanelHandoffStorage() {
  const api = getBrowserApi();
  return api.storage.session
    ? {
        area: api.storage.session,
        name: "session",
        key: STORAGE_KEYS.sidePanelHandoff,
      }
    : {
        area: api.storage.local,
        name: "local",
        key: STORAGE_KEYS.sidePanelHandoff,
      };
}

const TASKS = new Set<string>(Object.values(SIDE_PANEL_TASK));

export function readSidePanelHandoff(
  value: unknown,
): SidePanelHandoff | undefined {
  const handoff = value as Partial<SidePanelHandoff> | undefined;
  if (
    !handoff ||
    typeof handoff.id !== "string" ||
    typeof handoff.createdAt !== "number" ||
    !TASKS.has(String(handoff.task))
  )
    return undefined;
  if (handoff.task === SIDE_PANEL_TASK.continue && !handoff.result)
    return undefined;
  if (
    handoff.task === SIDE_PANEL_TASK.skill &&
    (typeof handoff.skill !== "string" || !handoff.skill)
  )
    return undefined;
  if (
    handoff.task === SIDE_PANEL_TASK.openChat &&
    typeof handoff.chatId !== "string"
  )
    return undefined;
  if (
    handoff.task === SIDE_PANEL_TASK.checkSkill &&
    typeof handoff.skillId !== "string"
  )
    return undefined;
  return handoff as SidePanelHandoff;
}

export function leaveSidePanelHandoff(
  request: SidePanelHandoffRequest,
  context: Pick<
    SidePanelHandoff,
    "windowId" | "tabId" | "pageTitle" | "pageUrl"
  > = {},
) {
  const handoff: SidePanelHandoff = {
    ...request,
    ...context,
    id: crypto.randomUUID(),
    createdAt: Date.now(),
  };
  const { area, key } = sidePanelHandoffStorage();
  return area.set({ [key]: handoff });
}
