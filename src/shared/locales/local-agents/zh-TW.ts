import type { LocalAgentsLocaleMessages } from "./en-US";

export const localAgentsZhTW: LocalAgentsLocaleMessages = {
  title: "本機智慧體",
  description:
    "讓這台電腦上的程式設計智慧體（例如 Claude Code 或 Codex）使用這個瀏覽器，包括你的分頁和登入狀態。每個智慧體各自顯示為一個聊天，可隨時停止。",
  checking: "正在尋找連接器…",
  connectorTitle: "安裝連接器",
  connectorMissing: "在終端機執行一次這個指令。完成後本頁會自動繼續。",
  connectorOutdated:
    "這台電腦上的連接器版本太舊，不支援本機智慧體。在終端機執行這個指令來更新。",
  connected: "已連接",
  driving: "正在使用瀏覽器",
  notFound: "這台電腦上找不到",
  notFoundHint: (agent: string) => `請先安裝 ${agent}，再回到這裡。`,
  connect: "連接",
  connecting: "正在連接…",
  connectPreview: (agent: string) =>
    `OpenBrowserAgent 會執行以下指令，把自己加入 ${agent}：`,
  restartHint: (agent: string) =>
    `開啟新的 ${agent} 工作階段即可使用這個瀏覽器。`,
  connectFailed: (agent: string) => `無法連接 ${agent}`,
  access: "權限",
  canAct: "可以操作",
  readOnly: "唯讀",
  accessDescription: "唯讀模式可以查看網頁，但不能點擊、輸入或修改網頁。",
  disconnect: "中斷連接",
  leftover: (agent: string) =>
    `${agent} 的設定中還留著一個不再使用的「openbrowseragent」項目。它已無法再連接，你也可以在那裡刪除它。`,
  stop: "停止",
  chatRunning: "一個本機智慧體正在使用瀏覽器，它的步驟顯示在這裡。",
  chatEnded: "一個本機智慧體在這個聊天中使用過瀏覽器，這裡無法繼續這個聊天。",
};
