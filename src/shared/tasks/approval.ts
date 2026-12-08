import { canonicalJson, sameJson } from "../sync/codec";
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

type Definition = Pick<
  TaskApproval,
  "prompt" | "trigger" | "agentId" | "readOnly"
>;

export function definitionOf(value: Definition) {
  return {
    prompt: value.prompt,
    trigger: value.trigger,
    agentId: value.agentId,
    ...(value.readOnly ? { readOnly: true } : {}),
  };
}

const covered = definitionOf;

export function sameDefinition(a: Definition, b: Definition) {
  return sameJson(definitionOf(a), definitionOf(b));
}

export function restartsSchedule(
  before: Pick<Definition, "prompt" | "trigger"> | undefined,
  after: Pick<Definition, "prompt" | "trigger">,
) {
  return (
    !before ||
    before.prompt !== after.prompt ||
    !sameJson(before.trigger, after.trigger)
  );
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
