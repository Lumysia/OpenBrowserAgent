import { DEFAULT_AGENT_ICON_ID } from "./agent-icon-registry";
import type { Agent } from "./types";

export const TOOL_GROUPS = [
  "pages",
  "browser",
  "web",
  "images",
  "skills",
  "history",
  "subAgents",
  "mcp",
  "mcpServers",
  "localExecution",
  "scripts",
  "devtools",
  "tasks",
] as const;

export type ToolGroup = (typeof TOOL_GROUPS)[number];

export type Capability = {
  id: string;
  groups: ToolGroup[];
  ask?: boolean;
  needsDebugger?: boolean;
};

export const CAPABILITIES: readonly Capability[] = [
  { id: "pagesAndWeb", groups: ["pages", "web"] },
  { id: "browser", groups: ["browser"] },
  { id: "skillsAndImages", groups: ["skills", "subAgents", "images"] },
  { id: "connectedTools", groups: ["mcp"], ask: true },
  { id: "localCommands", groups: ["localExecution"], ask: true },
  { id: "manage", groups: ["history", "tasks", "mcpServers"] },
  { id: "devtools", groups: ["devtools"], needsDebugger: true },
  { id: "scripts", groups: ["scripts"], needsDebugger: true },
];

const ASK_TOOL_GROUPS = CAPABILITIES.filter((item) => item.ask).flatMap(
  (item) => item.groups,
);

export const PAGE_TOOL_GROUPS: ToolGroup[] = ["pages", "browser", "web"];

export const DEFAULT_AGENT_ID = "general-agent";
export const ASK_AGENT_ID = "ask-agent";

export const DEFAULT_AGENT: Agent = {
  id: DEFAULT_AGENT_ID,
  name: "Browse",
  description: "",
  icon: "compass",
  prompt: "",
  toolGroups: [
    "pages",
    "browser",
    "web",
    "images",
    "skills",
    "subAgents",
    "mcp",
    "mcpServers",
    "localExecution",
    "devtools",
    "tasks",
  ],
  workspace: false,
  actUnattended: false,
  builtin: true,
  createdAt: 0,
  updatedAt: 0,
};

export const RETIRED_ASK_AGENT: Agent = {
  id: ASK_AGENT_ID,
  name: "Ask",
  description: "Ask questions about web pages",
  icon: "help",
  prompt:
    "Answer questions about the pages, files and text the user shares. Read pages, but do not operate the browser or change pages.",
  toolGroups: ["pages", "web", "images", "skills"],
  workspace: false,
  actUnattended: false,
  createdAt: 0,
  updatedAt: 0,
};

export const BUILTIN_AGENTS = [DEFAULT_AGENT];

const CUSTOM_AGENT_TOOL_GROUPS = TOOL_GROUPS.filter(
  (group) => group !== "scripts",
);

export function createAgentDraft(name: string): Agent {
  const now = Date.now();
  return {
    id: crypto.randomUUID(),
    name,
    description: "",
    icon: DEFAULT_AGENT_ICON_ID,
    prompt: "",
    toolGroups: [...CUSTOM_AGENT_TOOL_GROUPS],
    workspace: true,
    actUnattended: false,
    createdAt: now,
    updatedAt: now,
  };
}

export function normalizeAgents(value: Agent[] | undefined) {
  const agents = Array.isArray(value)
    ? value.filter(
        (agent) =>
          !!agent?.id &&
          typeof agent.name === "string" &&
          !(agent.id === ASK_AGENT_ID && agent.builtin),
      )
    : [];
  const existingIds = new Set(agents.map((agent) => agent.id));
  return [
    ...BUILTIN_AGENTS.filter((agent) => !existingIds.has(agent.id)),
    ...agents.map((agent) => {
      const builtin = BUILTIN_AGENTS.find((item) => item.id === agent.id);
      if (builtin)
        return {
          ...builtin,
          createdAt: agent.createdAt || 0,
          updatedAt: agent.updatedAt || 0,
        };
      return normalizeAgent(agent);
    }),
  ];
}

function askGroupsOf(agent: Agent) {
  const asked = ASK_TOOL_GROUPS.filter(
    (group) =>
      Array.isArray(agent.askGroups) && agent.askGroups.includes(group),
  );
  return asked.length ? asked : undefined;
}

function normalizeAgent(agent: Agent): Agent {
  const askGroups = askGroupsOf(agent);
  return {
    ...agent,
    name: agent.name.trim() || DEFAULT_AGENT.name,
    prompt: typeof agent.prompt === "string" ? agent.prompt : "",
    toolGroups: (Array.isArray(agent.toolGroups)
      ? TOOL_GROUPS.filter((group) => agent.toolGroups.includes(group))
      : [...CUSTOM_AGENT_TOOL_GROUPS]
    ).filter((group) => !askGroups?.includes(group)),
    askGroups,
    modelId: agent.modelId || undefined,
    workspace: agent.workspace !== false,
    actUnattended: agent.actUnattended === true,
    createdAt: agent.createdAt || 0,
    updatedAt: agent.updatedAt || agent.createdAt || 0,
  };
}

export function findAgent(agents: Agent[] | undefined, agentId?: string) {
  const found = normalizeAgents(agents).find((agent) => agent.id === agentId);
  return found ?? (agentId === ASK_AGENT_ID ? RETIRED_ASK_AGENT : undefined);
}

export function resolveAgent(agents: Agent[] | undefined, agentId?: string) {
  const normalized = normalizeAgents(agents);
  return (
    findAgent(normalized, agentId) ||
    normalized.find((agent) => agent.id === DEFAULT_AGENT_ID) ||
    normalized[0]
  );
}

export function isBuiltinAgentId(agentId: string) {
  return BUILTIN_AGENTS.some((agent) => agent.id === agentId);
}

export function mayActUnattended(agent: Agent) {
  return !agent.builtin && agent.actUnattended === true;
}

export function hasToolGroup(agent: Agent, group: ToolGroup) {
  return agent.toolGroups.includes(group) || !!agent.askGroups?.includes(group);
}

export function inheritApproval(child: Agent, parent: Agent): Agent {
  const inherited = (parent.askGroups ?? []).filter((group) =>
    hasToolGroup(child, group),
  );
  if (!inherited.length) return child;
  return {
    ...child,
    toolGroups: child.toolGroups.filter((group) => !inherited.includes(group)),
    askGroups: [...new Set([...(child.askGroups ?? []), ...inherited])],
  };
}

export function needsApproval(
  agent: Agent | undefined,
  group: ToolGroup | undefined,
) {
  return !!group && !!agent?.askGroups?.includes(group);
}
