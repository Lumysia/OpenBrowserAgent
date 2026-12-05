import type { SettingsMessages } from "./en-US";

export const settingsZhTW: SettingsMessages = {
  providersModels: "AI 提供者和模型",
  agentsSkills: "智慧體和技能",
  onPages: "網頁功能",
  advanced: "進階",
  translate: "翻譯",
  rightClick: "右鍵選單",
  troubleshooting: "疑難排解",
  shortcuts: "鍵盤快速鍵",
  shortcutsDescription:
    "OpenBrowserAgent 各項指令的快速鍵。快速鍵由瀏覽器管理，請在瀏覽器的快速鍵設定中修改。",
  shortcutNone: "未設定",
  changeShortcuts: "修改快速鍵",
  shortcutsFirefoxHint:
    "如需修改，請開啟 about:addons，點選齒輪按鈕並選擇「管理擴充套件快速鍵」。",
  openMenuCommand: "開啟選單",
  openSidePanelCommand: "開啟側邊欄",
  smartBarCommand: "為選取的文字顯示智慧工具列",
  translatePageCommand: "翻譯此頁面或顯示原文",
  sidePanelShortcutHint: "請在瀏覽器的快速鍵設定中選擇按鍵，例如 {keys}。",
  commandShortcut: {
    current: "快速鍵：{shortcut}",
    none: "尚未設定快速鍵",
    change: "變更快速鍵",
  },
  chatBehavior: "對話行為",
  chatBehaviorDescription: "側邊欄中的捲動、重試、工具步數和節日彩蛋。",
  models: "模型",
  modelsDescription: "每項功能使用的模型。除非另行選擇，否則都使用對話模型。",
  modelChat: "對話",
  modelHelper: "輔助",
  modelSmartBar: "智慧工具列",
  modelTranslation: "翻譯",
  modelTranslationUnavailable:
    "網頁翻譯目前使用 {engine}，而非 AI 模型。請在「網頁翻譯」設定中變更翻譯引擎。",
  modelImages: "圖片",
  translateMenuItems: "右鍵選單項目",
  translateMenuItemsDescription:
    "右鍵選單中的翻譯項目。右鍵選單本身在「右鍵選單」中開啟或關閉。",
  pinned: {
    label: "已釘選的技能",
    add: "釘選技能",
    remove: "取消釘選 {skill}",
    none: "尚未釘選技能。",
    full: "這裡最多可釘選 {max} 個技能。",
  },
  newChatSuggestions: "新對話中的建議",
  newChatSuggestionsDescription:
    "釘選的技能會在空白對話中顯示為按鈕，並在你正在瀏覽的頁面上執行。",
};
