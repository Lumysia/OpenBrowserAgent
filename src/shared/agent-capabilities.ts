import { TOOL_GROUPS, type ToolGroup } from "./agents";
import type { Agent } from "./types";

export const CAPABILITY_STATE = {
  allow: "allow",
  ask: "ask",
  off: "off",
  mixed: "mixed",
} as const;

export type CapabilityState =
  (typeof CAPABILITY_STATE)[keyof typeof CAPABILITY_STATE];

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

export function capabilityState(
  agent: Agent,
  capability: Capability,
): CapabilityState {
  const allowed = capability.groups.filter((group) =>
    agent.toolGroups.includes(group),
  );
  const asked = capability.groups.filter((group) =>
    agent.askGroups?.includes(group),
  );
  const every = (found: ToolGroup[]) =>
    found.length === capability.groups.length;
  if (every(allowed)) return CAPABILITY_STATE.allow;
  if (capability.ask && every(asked)) return CAPABILITY_STATE.ask;
  return allowed.length || asked.length
    ? CAPABILITY_STATE.mixed
    : CAPABILITY_STATE.off;
}

export function withCapability(
  agent: Agent,
  capability: Capability,
  state: Exclude<CapabilityState, "mixed">,
): Pick<Agent, "toolGroups" | "askGroups"> {
  const own = (group: ToolGroup) => capability.groups.includes(group);
  const asking = state === CAPABILITY_STATE.ask && capability.ask;
  const toolGroups = TOOL_GROUPS.filter((group) =>
    own(group)
      ? state === CAPABILITY_STATE.allow
      : agent.toolGroups.includes(group),
  );
  const askGroups = [
    ...(agent.askGroups ?? []).filter((group) => !own(group)),
    ...(asking ? capability.groups : []),
  ];
  return { toolGroups, askGroups: askGroups.length ? askGroups : undefined };
}
