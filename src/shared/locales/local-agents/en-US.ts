export const localAgentsEnUS = {
  title: "Local agents",
  description:
    "Let coding agents on this computer, such as Claude Code or Codex, use this browser with your tabs and sign-ins. Each one shows as its own chat, with Stop.",
  checking: "Looking for the connector…",
  connectorTitle: "Install the connector",
  connectorMissing:
    "Run this once in a terminal. This page continues by itself when it's done.",
  connectorOutdated:
    "The connector on this computer is too old for local agents. Run this in a terminal to update it.",
  connected: "Connected",
  driving: "Using the browser",
  notFound: "Not found on this computer",
  notFoundHint: (agent: string) => `Install ${agent} first, then come back.`,
  connect: "Connect",
  connecting: "Connecting…",
  connectPreview: (agent: string) =>
    `OpenBrowserAgent adds itself to ${agent} by running:`,
  restartHint: (agent: string) =>
    `Start a new ${agent} session to use this browser.`,
  connectFailed: (agent: string) => `Couldn't connect ${agent}`,
  access: "Access",
  canAct: "Can act",
  readOnly: "Read only",
  accessDescription:
    "Read only can look at pages but not click, type or change them.",
  disconnect: "Disconnect",
  leftover: (agent: string) =>
    `${agent} keeps an unused "openbrowseragent" entry in its settings. It can no longer connect; remove it there if you like.`,
  stop: "Stop",
  chatRunning: "A local agent is using the browser. Its steps show here.",
  chatEnded:
    "A local agent used the browser in this chat. It can't be continued here.",
};

export type LocalAgentsLocaleMessages = typeof localAgentsEnUS;
