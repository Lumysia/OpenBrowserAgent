import { TOOL_NAME, type ToolName } from "./tool-names";
import type { ToolGroup } from "./agents";
import {
  AGENT_ID_PATTERN,
  AGENT_TOKEN_PATTERN,
} from "../../packages/local-execution-bridge/bin/runtime/agent-protocol.mjs";

export const OUTSIDE_AGENT_ACCESS = { read: "read", act: "act" } as const;
export type OutsideAgentAccess =
  (typeof OUTSIDE_AGENT_ACCESS)[keyof typeof OUTSIDE_AGENT_ACCESS];

export type OutsideAgent = {
  id: string;
  name: string;
  token: string;
  access: OutsideAgentAccess;
  scripts: boolean;
  connectedAt: number;
};

export const OUTSIDE_AGENT_DEFAULTS = {
  access: OUTSIDE_AGENT_ACCESS.act,
  scripts: false,
} as const;

export const OUTSIDE_AGENT_TOOLS: ToolName[] = [
  TOOL_NAME.tabs,
  TOOL_NAME.snapshot,
  TOOL_NAME.find,
  TOOL_NAME.read,
  TOOL_NAME.act,
  TOOL_NAME.editPage,
  TOOL_NAME.webSearch,
  TOOL_NAME.screenshot,
  TOOL_NAME.downloads,
  TOOL_NAME.devtools,
  TOOL_NAME.runScript,
];

export const OUTSIDE_AGENT_TOOL_GROUPS: ToolGroup[] = [
  "pages",
  "browser",
  "web",
  "devtools",
];

export const OUTSIDE_AGENT_SCRIPT_GROUPS: ToolGroup[] = ["scripts"];

export function outsideAgentToolGroups(agent: Pick<OutsideAgent, "scripts">) {
  return [
    ...OUTSIDE_AGENT_TOOL_GROUPS,
    ...(agent.scripts ? OUTSIDE_AGENT_SCRIPT_GROUPS : []),
  ];
}

export function createOutsideAgentToken() {
  return Array.from(crypto.getRandomValues(new Uint8Array(32)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export function normalizeOutsideAgents(value: unknown): OutsideAgent[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.flatMap((item) => {
    const entry = (item || {}) as Partial<OutsideAgent>;
    const id = typeof entry.id === "string" ? entry.id : "";
    const token = typeof entry.token === "string" ? entry.token : "";
    if (
      !AGENT_ID_PATTERN.test(id) ||
      !AGENT_TOKEN_PATTERN.test(token) ||
      seen.has(id)
    )
      return [];
    seen.add(id);
    return [
      {
        id,
        name: typeof entry.name === "string" && entry.name ? entry.name : id,
        token,
        access:
          entry.access === OUTSIDE_AGENT_ACCESS.read
            ? OUTSIDE_AGENT_ACCESS.read
            : OUTSIDE_AGENT_DEFAULTS.access,
        scripts: entry.scripts === true,
        connectedAt: Number(entry.connectedAt) || 0,
      },
    ];
  });
}
