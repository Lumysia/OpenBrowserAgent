import {
  DEFAULT_MAX_TOOL_STEPS,
  DEFAULT_WORKING_BUDGET_TOKENS,
} from "./config";
import type { Preferences } from "./types";
import { REASONING_DEFAULT } from "./reasoning";
import { DEFAULT_COLOR_SCHEME, DEFAULT_THEME } from "./theme/themes";
import {
  DEFAULT_CONTEXT_MENU_SETTINGS,
  normalizeContextMenuSettings,
} from "./context-menu";
import {
  DEFAULT_PAGE_TRANSLATE_SETTINGS,
  normalizePageTranslateSettings,
} from "./page-translate/settings";
import {
  DEFAULT_SMART_BAR_SETTINGS,
  normalizeSmartBarSettings,
} from "./smart-bar";

export const DEFAULT_PREFERENCES: Preferences = {
  colorScheme: DEFAULT_COLOR_SCHEME,
  accentColor: DEFAULT_THEME,
  autoScroll: true,
  holidayTouches: true,
  autoRetry: true,
  maxToolSteps: DEFAULT_MAX_TOOL_STEPS,
  workingBudgetTokens: DEFAULT_WORKING_BUDGET_TOKENS,
  reasoningEffort: REASONING_DEFAULT,
  helperModelId: "",
  smartBar: DEFAULT_SMART_BAR_SETTINGS,
  contextMenu: DEFAULT_CONTEXT_MENU_SETTINGS,
  pageTranslate: DEFAULT_PAGE_TRANSLATE_SETTINGS,
  tasksPaused: false,
};

export function mergePreferences(value: Partial<Preferences>): Preferences {
  return {
    ...DEFAULT_PREFERENCES,
    ...value,
    smartBar: normalizeSmartBarSettings(value.smartBar),
    contextMenu: normalizeContextMenuSettings(value.contextMenu),
    pageTranslate: normalizePageTranslateSettings(value.pageTranslate),
  };
}
