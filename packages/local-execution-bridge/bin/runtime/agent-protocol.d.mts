export declare const AGENT_PROTOCOL_VERSION: number;

export declare const AGENT_MESSAGE: {
  readonly listen: "agents.listen";
  readonly listening: "agents.listening";
  readonly open: "agents.open";
  readonly accept: "agents.accept";
  readonly reject: "agents.reject";
  readonly tools: "agents.tools";
  readonly call: "agents.call";
  readonly result: "agents.result";
  readonly cancel: "agents.cancel";
  readonly close: "agents.close";
  readonly setup: "agents.setup";
  readonly setupResult: "agents.setupResult";
};

export declare const AGENT_SETUP: {
  readonly detect: "detect";
  readonly preview: "preview";
  readonly connect: "connect";
  readonly disconnect: "disconnect";
};

export declare const AGENT_MCP_SERVER_NAME: string;
export declare const AGENT_TOKEN_ENV: string;
export declare const AGENT_TOKEN_PATTERN: RegExp;
export declare const AGENT_ID_PATTERN: RegExp;
