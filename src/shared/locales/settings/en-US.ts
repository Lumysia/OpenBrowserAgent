export const settingsEnUS = {
  providersModels: "AI providers & models",
  agentsSkills: "Agents & skills",
  onPages: "On pages",
  advanced: "Advanced",
  translate: "Translate",
  rightClick: "Right-click menu",
  troubleshooting: "Troubleshooting",
  shortcuts: "Keyboard shortcuts",
  shortcutsDescription:
    "Shortcuts for OpenBrowserAgent’s commands. The browser keeps them; change them in its shortcut settings.",
  shortcutNone: "Not set",
  changeShortcuts: "Change shortcuts",
  shortcutsFirefoxHint:
    'To change them, open about:addons, click the gear button and choose "Manage Extension Shortcuts".',
  openMenuCommand: "Open the menu",
  openSidePanelCommand: "Open the side panel",
  smartBarCommand: "Show the smart bar for the selected text",
  translatePageCommand: "Translate this page or show the original",
  sidePanelShortcutHint:
    "Pick a key in the browser’s shortcut settings, for example {keys}.",
  commandShortcut: {
    current: "Shortcut: {shortcut}",
    none: "No shortcut set",
    change: "Change shortcut",
  },
  chatBehavior: "Chat behavior",
  chatBehaviorDescription:
    "Scrolling, retries, tool steps and holiday touches in the side panel.",
  models: "Models",
  modelsDescription:
    "Which model each feature uses. Each one uses the chat model unless you pick another.",
  modelChat: "Chat",
  modelHelper: "Helper",
  modelSmartBar: "Smart bar",
  modelTranslation: "Translation",
  modelTranslationUnavailable:
    "Page translation uses {engine}, not an AI model. Change the engine in Page translation settings.",
  modelImages: "Images",
  translateMenuItems: "Right-click menu items",
  translateMenuItemsDescription:
    "Translation entries in the right-click menu. The menu itself is turned on or off under Right-click menu.",
  pinned: {
    label: "Pinned skills",
    add: "Pin a skill",
    remove: "Unpin {skill}",
    none: "No skills pinned.",
    full: "Up to {max} skills can be pinned here.",
  },
  newChatSuggestions: "Suggestions in a new chat",
  newChatSuggestionsDescription:
    "Pinned skills appear as buttons in an empty chat and run on the page you are viewing.",
};
export type SettingsMessages = typeof settingsEnUS;
