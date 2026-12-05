import type { LocalAgentsLocaleMessages } from "./en-US";

export const localAgentsZhCN: LocalAgentsLocaleMessages = {
  title: "本地智能体",
  description:
    "让本机上的编程智能体（如 Claude Code 或 Codex）使用这个浏览器，包括你的标签页和登录状态。每个智能体单独显示为一个聊天，可随时停止。",
  checking: "正在查找连接器…",
  connectorTitle: "安装连接器",
  connectorMissing: "在终端里运行一次这条命令。完成后本页会自动继续。",
  connectorOutdated:
    "本机的连接器版本太旧，不支持本地智能体。在终端里运行这条命令来更新。",
  connected: "已连接",
  driving: "正在使用浏览器",
  notFound: "本机未找到",
  notFoundHint: (agent: string) => `请先安装 ${agent}，再回来这里。`,
  connect: "连接",
  connecting: "正在连接…",
  connectPreview: (agent: string) =>
    `OpenBrowserAgent 会运行以下命令，把自己添加到 ${agent}：`,
  restartHint: (agent: string) => `新开一个 ${agent} 会话即可使用这个浏览器。`,
  connectFailed: (agent: string) => `无法连接 ${agent}`,
  access: "权限",
  canAct: "可以操作",
  readOnly: "只读",
  accessDescription: "只读模式可以查看网页，但不能点击、输入或修改网页。",
  disconnect: "断开连接",
  leftover: (agent: string) =>
    `${agent} 的设置里还留着一个不再使用的“openbrowseragent”条目。它已无法再连接，你也可以在那里删除它。`,
  stop: "停止",
  chatRunning: "一个本地智能体正在使用浏览器，它的步骤显示在这里。",
  chatEnded: "一个本地智能体在这个聊天中使用过浏览器，这里无法继续这个聊天。",
};
