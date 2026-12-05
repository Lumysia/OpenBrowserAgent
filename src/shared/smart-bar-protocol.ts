import type { LocaleMessages } from "./locales/en-US";
import type { Preferences } from "./types";
import type { SidePanelHandoffRequest } from "./side-panel-handoff";
import type { SmartBarGenerateAction, SmartBarItem } from "./smart-bar";

export const SMART_BAR_MESSAGE = {
  prepare: "smart-bar:prepare",
  hideOnSite: "smart-bar:hide-on-site",
  turnOff: "smart-bar:turn-off",
  openSidePanel: "smart-bar:open-side-panel",
  allowProvider: "smart-bar:allow-provider",
  showForSelection: "smart-bar:show-for-selection",
  settingsChanged: "smart-bar:settings-changed",
} as const;

export const SMART_BAR_STREAM_PORT = "smart-bar-stream";

export const SMART_BAR_COMMAND = "smart-bar";

export type SmartBarMessages = LocaleMessages["smartBar"];

export type SmartBarShowReason = "selection" | "shortcut" | "menu";

export type SmartBarShowForSelectionMessage = {
  type: typeof SMART_BAR_MESSAGE.showForSelection;
  action?: SmartBarGenerateAction;
};

export type SmartBarPrepareRequest = {
  type: typeof SMART_BAR_MESSAGE.prepare;
  reason: SmartBarShowReason;
  uiLoaded: boolean;
  editable: boolean;
};

export type SmartBarPrepareResult = {
  onSelection: boolean;
  config?: SmartBarPageConfig;
};

export type SmartBarSettingsChangedMessage = {
  type: typeof SMART_BAR_MESSAGE.settingsChanged;
  onSelection: boolean;
};

export type SmartBarPageConfig = {
  items: SmartBarItem[];
  hideSite: string;
  messages: SmartBarMessages;
  providerConsent: LocaleMessages["providerConsent"];
  language: string;
  replyLanguage: string;
  translateLanguage: string;
  colorScheme: NonNullable<Preferences["colorScheme"]>;
  accentColor: NonNullable<Preferences["accentColor"]>;
};

export type SmartBarRunRequest = {
  type: "run";
  action: SmartBarGenerateAction;
  text: string;
  context?: { before: string; after: string; pageTitle?: string };
  sourceLanguage?: string;
  editable?: boolean;
};

export type SmartBarStreamEvent =
  | { type: "delta"; text: string }
  | { type: "restart" }
  | { type: "thinking" }
  | { type: "done" }
  | { type: "error"; error: string }
  | { type: "consent"; providerId: string; host: string };

export type SmartBarSidePanelRequest = Extract<
  SidePanelHandoffRequest,
  { task: "ask" | "searchWeb" | "continue" }
>;

export type SmartBarAllowProviderRequest = {
  type: typeof SMART_BAR_MESSAGE.allowProvider;
  providerId: string;
  host: string;
};

export type SmartBarOpenSidePanelRequest = {
  type: typeof SMART_BAR_MESSAGE.openSidePanel;
  request: SmartBarSidePanelRequest;
};
