export const AGENT_PROTOCOL_VERSION = 1;

export const AGENT_MESSAGE = {
  listen: "agents.listen",
  listening: "agents.listening",
  open: "agents.open",
  accept: "agents.accept",
  reject: "agents.reject",
  tools: "agents.tools",
  call: "agents.call",
  result: "agents.result",
  cancel: "agents.cancel",
  close: "agents.close",
  setup: "agents.setup",
  setupResult: "agents.setupResult",
};

export const AGENT_SETUP = {
  detect: "detect",
  preview: "preview",
  connect: "connect",
  disconnect: "disconnect",
};

export const AGENT_MCP_SERVER_NAME = "openbrowseragent";
export const AGENT_TOKEN_ENV = "OPENBROWSERAGENT_AGENT_TOKEN";
export const AGENT_TOKEN_PATTERN = /^[a-f0-9]{32,128}$/;
export const AGENT_ID_PATTERN = /^[a-z0-9-]{1,40}$/;
