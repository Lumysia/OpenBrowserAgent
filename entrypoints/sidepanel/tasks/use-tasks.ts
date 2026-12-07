import { useEffect } from "react";
import { storage } from "../../../src/shared/storage";
import {
  approveTask,
  createTask,
  deleteTask,
  discardTask,
  updateTask,
  type TaskDraft,
} from "../../../src/shared/tasks/edit";
import {
  sendTaskMessage,
  TASK_MESSAGE,
} from "../../../src/shared/tasks/messages";
import { pickableDevices } from "../../../src/shared/tasks/devices";
import { runContextFrom } from "../../../src/shared/tasks/run-context";
import type { ScheduledTask, TaskState } from "../../../src/shared/tasks/types";
import { useStoredState } from "../../../src/ui/useStoredState";

export function useTasks() {
  const [tasks] = useStoredState(storage.tasks);
  const [states] = useStoredState(storage.taskStates);
  const [devices] = useStoredState(storage.taskDevices);
  const [deviceId] = useStoredState(storage.taskDeviceId);
  const [preferences] = useStoredState(storage.preferences);
  const [agents] = useStoredState(storage.agents);
  const [approvals] = useStoredState(storage.agentActApprovals);

  useEffect(() => {
    sendTaskMessage({ type: TASK_MESSAGE.seen }).catch(() => undefined);
  }, []);

  const context = runContextFrom({ deviceId, preferences, agents, approvals });

  return {
    loading: !tasks || !states || !devices,
    tasks: tasks || [],
    states: states || {},
    devices: pickableDevices(
      devices || [],
      tasks || [],
      context.deviceId,
      Date.now(),
    ),
    context,
    save: (draft: TaskDraft, id?: string) =>
      id ? updateTask(id, draft) : createTask(draft),
    remove: (id: string) => deleteTask(id),
    allow: (id: string) => approveTask(id),
    discard: (id: string) => discardTask(id),
    runNow: (id: string) =>
      sendTaskMessage({ type: TASK_MESSAGE.runNow, taskId: id }),
    setPaused: async (
      task: ScheduledTask,
      state: TaskState,
      paused: boolean,
    ) => {
      if (paused) return updateTask(task.id, { enabled: false });
      if (!task.enabled) await updateTask(task.id, { enabled: true });
      if (state.pausedBy)
        await sendTaskMessage({ type: TASK_MESSAGE.resume, taskId: task.id });
    },
  };
}
