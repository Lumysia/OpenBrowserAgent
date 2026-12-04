import { getBrowserApi } from "../browser-api";
import { replyValue, type RuntimeReply } from "../runtime-messages";

export const TASK_MESSAGE = {
  runNow: "tasks:runNow",
  resume: "tasks:resume",
  seen: "tasks:seen",
} as const;

export type TaskMessage =
  | { type: typeof TASK_MESSAGE.runNow; taskId: string }
  | { type: typeof TASK_MESSAGE.resume; taskId: string }
  | { type: typeof TASK_MESSAGE.seen };

const MESSAGE_TYPES = new Set<string>(Object.values(TASK_MESSAGE));

export function isTaskMessage(message: unknown): message is TaskMessage {
  const type = (message as { type?: unknown } | undefined)?.type;
  return typeof type === "string" && MESSAGE_TYPES.has(type);
}

export async function sendTaskMessage(message: TaskMessage) {
  const reply = (await getBrowserApi().runtime.sendMessage(message)) as
    RuntimeReply<boolean> | undefined;
  return replyValue(reply, "The background");
}
