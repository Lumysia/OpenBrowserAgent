import { mayActUnattended, TOOL_GROUPS } from "../agents";
import { canonicalJson, sameJson } from "../sync/codec";
import type { Agent } from "../types";
import type { ScheduledTask, TaskApproval, TaskState } from "./types";

export function approvalOf(task: ScheduledTask, at: number): TaskApproval {
  return {
    prompt: task.prompt,
    trigger: task.trigger,
    agentId: task.agentId,
    enabled: task.enabled,
    ...(task.readOnly ? { readOnly: true } : {}),
    at,
  };
}

function covered(
  value: Pick<TaskApproval, "prompt" | "trigger" | "agentId" | "readOnly">,
) {
  return {
    prompt: value.prompt,
    trigger: value.trigger,
    agentId: value.agentId,
    ...(value.readOnly ? { readOnly: true } : {}),
  };
}

export function approvalKey(task: ScheduledTask) {
  return canonicalJson({ ...covered(task), enabled: task.enabled });
}

export function taskApproved(task: ScheduledTask, state: TaskState) {
  const approved = state.approved;
  return (
    !!approved &&
    sameJson(covered(approved), covered(task)) &&
    (!task.enabled || approved.enabled)
  );
}

export type AgentActApprovals = Record<string, { toolGroups: string[] }>;

function knownGroups(groups: string[]) {
  return TOOL_GROUPS.filter((group) => groups.includes(group));
}

export function agentActApproval(agent: Agent) {
  return { toolGroups: knownGroups(agent.toolGroups) };
}

export function mayActHere(agent: Agent, approvals: AgentActApprovals) {
  const approved = approvals[agent.id];
  return (
    mayActUnattended(agent) &&
    !!approved &&
    sameJson(
      { toolGroups: knownGroups(approved.toolGroups) },
      agentActApproval(agent),
    )
  );
}

export function agentsAwaitingOk(
  agents: Agent[],
  approvals: AgentActApprovals,
) {
  return agents
    .filter((agent) => mayActUnattended(agent) && !mayActHere(agent, approvals))
    .map((agent) => agent.id);
}

export function keptAgentApprovals(
  agents: Agent[],
  approvals: AgentActApprovals,
) {
  const acting = new Set(
    agents.filter(mayActUnattended).map((agent) => agent.id),
  );
  return Object.fromEntries(
    Object.entries(approvals).filter(([id]) => acting.has(id)),
  );
}
