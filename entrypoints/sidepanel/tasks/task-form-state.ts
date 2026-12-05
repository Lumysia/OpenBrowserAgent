import type { TaskDraft } from "../../../src/shared/tasks/edit";
import { cutText } from "../../../src/shared/text-limit";
import {
  normalizeTrigger,
  watchableUrl,
} from "../../../src/shared/tasks/normalize";
import {
  TASK_LIMITS,
  isKnownTrigger,
  type IntervalUnit,
  type ScheduledTask,
  type TriggerKind,
} from "../../../src/shared/tasks/types";

export type TaskForm = {
  title: string;
  prompt: string;
  kind: TriggerKind;
  at: string;
  every: string;
  unit: IntervalUnit;
  time: string;
  days: string[];
  url: string;
  selector: string;
  everyMinutes: string;
  agentId: string;
  deviceId: string;
  readOnly: boolean;
};

const pad = (value: number) => String(value).padStart(2, "0");

export function localDateTime(value: number) {
  const date = new Date(value);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function nextHour(now: number) {
  const date = new Date(now);
  date.setHours(date.getHours() + 1, 0, 0, 0);
  return date.getTime();
}

export function formFor(
  task: ScheduledTask | undefined,
  draft: Partial<TaskDraft> | undefined,
  defaults: { agentId: string; deviceId: string; url?: string; now: number },
): TaskForm {
  const source = task ?? draft;
  const trigger = source?.trigger;
  return {
    title: source?.title ?? "",
    prompt: source?.prompt ?? "",
    kind: trigger && isKnownTrigger(trigger) ? trigger.kind : "daily",
    at: localDateTime(
      trigger?.kind === "once" ? trigger.at : nextHour(defaults.now),
    ),
    every: String(trigger?.kind === "interval" ? trigger.every : 1),
    unit: trigger?.kind === "interval" ? trigger.unit : "hours",
    time:
      trigger?.kind === "daily" || trigger?.kind === "weekly"
        ? trigger.time
        : "09:00",
    days: (trigger?.kind === "weekly" ? trigger.days : [1]).map(String),
    url: trigger?.kind === "watch" ? trigger.url : (defaults.url ?? ""),
    selector: trigger?.kind === "watch" ? (trigger.selector ?? "") : "",
    everyMinutes: String(
      trigger?.kind === "watch"
        ? trigger.everyMinutes
        : TASK_LIMITS.defaultWatchMinutes,
    ),
    agentId: source?.agentId || defaults.agentId,
    deviceId: source?.deviceId || defaults.deviceId,
    readOnly: source?.readOnly === true,
  };
}

export type FormError = "invalidPrompt" | "invalidUrl" | "invalidAt";

export function draftFromForm(
  form: TaskForm,
): { draft: TaskDraft } | { error: FormError } {
  const prompt = form.prompt.trim();
  if (!prompt) return { error: "invalidPrompt" };
  if (form.kind === "watch" && !watchableUrl(form.url))
    return { error: "invalidUrl" };
  const at = Date.parse(form.at);
  if (form.kind === "once" && !Number.isFinite(at))
    return { error: "invalidAt" };
  const trigger = normalizeTrigger({
    kind: form.kind,
    at,
    every: form.every,
    unit: form.unit,
    time: form.time,
    days: form.days.map(Number),
    url: form.url,
    selector: form.selector,
    everyMinutes: form.everyMinutes,
  });
  if (!trigger)
    return { error: form.kind === "watch" ? "invalidUrl" : "invalidAt" };
  return {
    draft: {
      title:
        form.title.trim() ||
        cutText(prompt.replace(/\s+/g, " "), {
          maxChars: 60,
          boundary: "word",
        }),
      prompt,
      agentId: form.agentId,
      trigger,
      deviceId: form.deviceId,
      readOnly: form.readOnly,
    },
  };
}
