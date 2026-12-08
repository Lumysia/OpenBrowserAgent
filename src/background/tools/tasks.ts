import { SCHEDULE_KINDS } from "../../shared/tasks/schedule-spec";
import { TASK_LIMITS } from "../../shared/tasks/types";
import type { Agent } from "../../shared/types";
import { EVENT_LIMITS, TASK_EVENT_KINDS } from "../../shared/tasks/events";
import { TOOL_NAME } from "../../shared/tool-names";
import { trimmedString } from "../../shared/values";
import {
  createTaskAction,
  deleteTaskAction,
  getTask,
  listTasks,
  runTaskNow,
  setTaskPaused,
  updateTaskAction,
} from "./task-actions";
import { fail, json, ok, schema, type ToolDefinition } from "./types";

const OUTCOMES = ["report", "nothing", "met", "notMet"] as const;

export const taskResultTool: ToolDefinition = {
  name: TOOL_NAME.taskResult,
  effects: "read",
  available: (setup) => !!setup.unattended?.report,
  summary: "Report the outcome of this scheduled task run",
  description:
    'Report how this scheduled task run came out, once, before your final answer. outcome: "report" (something to tell the user) or "nothing" for a time task; "met" or "notMet" for a watch. summary: one sentence for the notification.',
  parameters: schema(
    {
      outcome: { type: "string", enum: [...OUTCOMES] },
      summary: { type: "string" },
    },
    ["outcome", "summary"],
  ),
  async execute(input, { run }) {
    const outcome = OUTCOMES.find((item) => item === input.outcome);
    if (!outcome) return fail(`outcome must be one of ${OUTCOMES.join(", ")}.`);
    const summary = trimmedString(input.summary).slice(
      0,
      TASK_LIMITS.summaryChars,
    );
    run.unattended?.report?.({ outcome, summary });
    return ok("Recorded. Now give your final answer.", { outcome, summary });
  },
};

const ACTIONS = [
  "list",
  "get",
  "create",
  "update",
  "delete",
  "runNow",
  "pause",
  "resume",
] as const;

export const tasksTool: ToolDefinition = {
  name: TOOL_NAME.tasks,
  group: "tasks",
  effects: { byAction: { list: "read", get: "read" } },
  available: (setup) => setup.depth === 0 && !setup.unattended,
  summary:
    "List, create, change, run, pause or delete scheduled tasks, page watches and event tasks",
  description: `Manage the user's scheduled tasks, page watches and event tasks when they ask ("every morning…", "in an hour…", "tell me when this page…", "whenever I open…", "stop that watch"). A task runs later on its own with an agent, and the user gets a notification with the result.
action: list (every task with its id, schedule, agent, device, state, last result and next run); get (one task by id, with its prompt, recent runs' chat ids and the answers of its last runs, which each run also sees); create; update (id and the fields to change); delete (id); runNow (id; only tasks of this device that are allowed); pause / resume (id).
Schedule fields: kind: once (at: local date and time, ISO 8601 such as 2026-05-01T09:00; or inMinutes: minutes from now, for "in 5 minutes"), interval (every, unit: minutes|hours|days), daily (times: list of HH:MM, or time for one), weekly (times or time, days: 0=Sunday..6), monthly (times or time, monthDays: 1..31, -1 = last day of the month), watch (url, everyMinutes >= ${TASK_LIMITS.minWatchMinutes}, default ${TASK_LIMITS.defaultWatchMinutes}; checks the page cheaply and runs the agent only when it changed), event (starts on a browser event instead of a time: event pageLoaded with urlPattern, when a page whose address matches finishes loading in a tab, and the run then works in that tab; browserStarted; downloadFinished, with an optional urlPattern for the download's address. urlPattern uses * for any text; without a scheme it matches any, e.g. "shop.example/products/*". Events within coalesceSeconds (default ${EVENT_LIMITS.defaultCoalesceSeconds}) start one run, and at most maxRunsPerHour (default ${EVENT_LIMITS.defaultMaxRunsPerHour}, 0 = no cap) event runs start in any hour; pages a task run opens never start a task. Example: "whenever I open a product page on this shop, check its price history" is kind event, event pageLoaded, urlPattern "<the shop's host>/product/*"). For daily, weekly and monthly, every skips periods (every: 2 with weekly = every other week). Any of interval, daily, weekly and monthly may end: until (a local date, meaning the end of that day, or date and time; "" removes it) and/or count (runs in all from now; 0 removes it). Example: "weekdays at 9 and 18 until the end of the month" is kind weekly, days [1,2,3,4,5], times ["09:00","18:00"], until the month's last date. In update, give kind for a new schedule or only the fields to change.
prompt: what to do each run, or for a watch the condition and what to report. create runs with your agent; update may name another agent (agent: its name). By default a run may use all of its agent's tools, including clicking, typing and changing pages. readOnly: true makes the task only read, search and report; use it for tasks that need no clicking or typing. Tell the user what you did and when it runs next (nextRun, in local time).`,
  parameters: schema(
    {
      action: { type: "string", enum: [...ACTIONS] },
      id: { type: "string", description: "The task's id (from list)." },
      title: { type: "string" },
      prompt: { type: "string" },
      agent: { type: "string" },
      enabled: { type: "boolean" },
      readOnly: {
        type: "boolean",
        description:
          "Runs only read, search and report, whatever its agent may do.",
      },
      kind: {
        type: "string",
        enum: [...SCHEDULE_KINDS, "watch", "event"],
      },
      event: { type: "string", enum: [...TASK_EVENT_KINDS] },
      urlPattern: { type: "string" },
      coalesceSeconds: { type: "number" },
      maxRunsPerHour: { type: "number" },
      at: { type: "string" },
      inMinutes: { type: "number" },
      every: { type: "number" },
      unit: { type: "string", enum: ["minutes", "hours", "days"] },
      time: { type: "string" },
      times: { type: "array", items: { type: "string" } },
      days: { type: "array", items: { type: "number" } },
      monthDays: { type: "array", items: { type: "number" } },
      until: { type: "string" },
      count: { type: "number" },
      url: { type: "string" },
      everyMinutes: { type: "number" },
    },
    ["action"],
  ),
  async execute(input, { run }) {
    const action = ACTIONS.find((item) => item === input.action);
    if (!action) return fail(`action must be one of ${ACTIONS.join(", ")}.`);
    const outcome = await TASK_ACTIONS[action](input, run.agent);
    return json({ action, ...outcome });
  },
};

const TASK_ACTIONS: Record<
  (typeof ACTIONS)[number],
  (
    input: Record<string, unknown>,
    agent: Agent,
  ) => Promise<Record<string, unknown>>
> = {
  list: () => listTasks(),
  get: (input) => getTask(input),
  create: (input, agent) => createTaskAction(input, agent),
  update: (input) => updateTaskAction(input),
  delete: (input) => deleteTaskAction(input),
  runNow: (input) => runTaskNow(input),
  pause: (input) => setTaskPaused(input, true),
  resume: (input) => setTaskPaused(input, false),
};
