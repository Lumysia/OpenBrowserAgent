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
