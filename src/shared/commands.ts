import { SIDE_PANEL_SHORTCUT } from "./config";
import type { Messages } from "./i18n";
import { PAGE_TRANSLATE_COMMAND } from "./page-translate/protocol";
import { SMART_BAR_COMMAND } from "./smart-bar-protocol";

export const ACTION_COMMAND = "_execute_action";
export const ACTION_COMMANDS = [ACTION_COMMAND, "_execute_browser_action"];

export const SIDE_PANEL_COMMAND = "open-side-panel";

export const MANIFEST_COMMANDS = {
  [ACTION_COMMAND]: {
    description: "OpenBrowserAgent",
  },
  [SIDE_PANEL_COMMAND]: {
    suggested_key: { ...SIDE_PANEL_SHORTCUT },
    description: "__MSG_openSidePanelCommand__",
  },
  [SMART_BAR_COMMAND]: {
    description: "__MSG_smartBarCommand__",
  },
  [PAGE_TRANSLATE_COMMAND]: {
    suggested_key: { default: "Alt+A", mac: "MacCtrl+Shift+A" },
    description: "__MSG_translatePageCommand__",
  },
};

type SettingsText = {
  [Key in keyof Messages["settings"]]: Messages["settings"][Key] extends string
    ? Key
    : never;
}[keyof Messages["settings"]];

export const COMMAND_TITLES: Record<string, SettingsText> = {
  [ACTION_COMMAND]: "openMenuCommand",
  _execute_browser_action: "openMenuCommand",
  [SIDE_PANEL_COMMAND]: "openSidePanelCommand",
  [SMART_BAR_COMMAND]: "smartBarCommand",
  [PAGE_TRANSLATE_COMMAND]: "translatePageCommand",
};

export function commandTitle(
  command: { name: string; description: string },
  t: Messages,
) {
  const key = COMMAND_TITLES[command.name];
  return key ? t.settings[key] : command.description || command.name;
}

export function suggestedSidePanelKeys(platform: string) {
  return /mac/i.test(platform)
    ? SIDE_PANEL_SHORTCUT.mac
    : SIDE_PANEL_SHORTCUT.default;
}
