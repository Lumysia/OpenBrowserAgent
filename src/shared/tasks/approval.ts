import { mayActUnattended } from "../agents";
import { canonicalJson, sameJson } from "../sync/codec";
import type { Agent } from "../types";
import type { ScheduledTask, TaskApproval, TaskState } from "./types";

export function approvalOf(task: ScheduledTask, at: number): TaskApproval {
  return {
    prompt: task.prompt,
    trigger: task.trigger,
    agentId: task.agentId,
    enabled: task.enabled,
    at,
  };
}

function covered(value: Pick<TaskApproval, "prompt" | "trigger" | "agentId">) {
  return {
    prompt: value.prompt,
    trigger: value.trigger,
    agentId: value.agentId,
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

export function agentActApproval(agent: Agent) {
  return { toolGroups: [...agent.toolGroups].sort() };
}

export function mayActHere(agent: Agent, approvals: AgentActApprovals) {
  return (
    mayActUnattended(agent) &&
    sameJson(approvals[agent.id], agentActApproval(agent))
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
