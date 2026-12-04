import {
  hideSmartBarOnHost,
  isSmartBarOnHost,
  normalizeSmartBarSettings,
  showSmartBarOnHost,
} from "./smart-bar";
import type { Preferences } from "./types";

export const PAGE_TOOLS_MESSAGE = {
  state: "page-tools:state",
  change: "page-tools:change",
  changed: "page-tools:changed",
} as const;

export type PageToolsState = {
  host?: string;
  translated: boolean;
  smartBar: boolean;
  video: boolean;
  subtitles: boolean;
};

export type PageToolChange =
  | { tool: "translate" }
  | { tool: "smartBar"; on: boolean }
  | { tool: "subtitles"; on: boolean };

export type PageToolsStateMessage = {
  type: typeof PAGE_TOOLS_MESSAGE.state;
  tabId: number;
};

export type PageToolsChangeMessage = {
  type: typeof PAGE_TOOLS_MESSAGE.change;
  tabId: number;
  change: PageToolChange;
};

export function pageToolsState({
  host,
  preferences,
  translated,
  video,
  subtitles,
}: {
  host: string | undefined;
  preferences: Preferences;
  translated: boolean;
  video: boolean;
  subtitles: boolean;
}): PageToolsState {
  const smartBar = normalizeSmartBarSettings(preferences.smartBar);
  return {
    host,
    translated: !!host && translated,
    smartBar: !!host && isSmartBarOnHost(smartBar, host),
    video: !!host && video,
    subtitles: !!host && video && subtitles,
  };
}

export function applyPageToolSetting(
  preferences: Preferences,
  host: string | undefined,
  change: PageToolChange,
): Preferences | undefined {
  if (change.tool !== "smartBar" || !host) return undefined;
  const smartBar = normalizeSmartBarSettings(preferences.smartBar);
  return {
    ...preferences,
    smartBar: change.on
      ? showSmartBarOnHost(smartBar, host)
      : hideSmartBarOnHost(smartBar, host),
  };
}
