import { sendRuntimeRequest } from "./runtime-messages";

export const OUTSIDE_AGENTS_RUNTIME_MESSAGE_TYPE = "outside-agents.request";

export const OUTSIDE_RELAY_STATE = {
  off: "off",
  connecting: "connecting",
  listening: "listening",
  unavailable: "unavailable",
  outdated: "outdated",
} as const;

export type OutsideRelayState =
  (typeof OUTSIDE_RELAY_STATE)[keyof typeof OUTSIDE_RELAY_STATE];

export type OutsideRelayStatus = { state: OutsideRelayState; error?: string };

export const OUTSIDE_HOST_STATE = {
  ready: "ready",
  missing: "missing",
  outdated: "outdated",
} as const;

export type OutsideHostState =
  (typeof OUTSIDE_HOST_STATE)[keyof typeof OUTSIDE_HOST_STATE];

export type DetectedOutsideAgent = {
  id: string;
  name: string;
  installed: boolean;
  version: string;
};

export type OutsideAgentDetection = {
  host: OutsideHostState;
  error?: string;
  agents: DetectedOutsideAgent[];
  serverCommand: string;
};

export type OutsideAgentSession = {
  chatId?: string;
  agentId: string;
  title: string;
};

export type OutsideAgentsStatus = {
  relay: OutsideRelayStatus;
  sessions: OutsideAgentSession[];
};

export type OutsideAgentPreview = { command: string[] };

type OutsideAgentsRequest =
  | { operation: "status" }
  | { operation: "detect" }
  | { operation: "preview"; agent: string }
  | { operation: "connect"; agent: string; name: string }
  | { operation: "disconnect"; agent: string };

export function sendOutsideAgentsRequest<T>(request: OutsideAgentsRequest) {
  return sendRuntimeRequest<T>(
    { type: OUTSIDE_AGENTS_RUNTIME_MESSAGE_TYPE, ...request },
    "Local agents",
  );
}
