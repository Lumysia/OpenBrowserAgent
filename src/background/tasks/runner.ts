import { resolveAgent } from "../../shared/agents";
import { getBrowserApi } from "../../shared/browser-api";
import type { ReplyFailure } from "../../shared/reply-failure";
import { storage } from "../../shared/storage";
import {
  TASK_RESULT,
  TASK_LIMITS,
  type ScheduledTask,
  type TaskResult,
  type TaskResultStatus,
  type TaskState,
  type WatchBaseline,
} from "../../shared/tasks/types";
import {
  compareWithBaseline,
  normalizeWatchedText,
  observation,
} from "../../shared/tasks/watch-text";
import { closeAgentTabs } from "../agent-tabs";
import { runBackgroundChat } from "../sub-agent-run";
import type { TaskOutcome } from "../tools/types";
import {
  eventInstruction,
  timeTaskInstruction,
  watchInstruction,
  type RunBrief,
} from "./run-prompt";
import {
  closeTaskTab,
  openTaskTab,
  pageUnreachable,
  readWatchedText,
  taskTabOwner,
} from "./watch-page";

export type RunOutcome = {
  result: TaskResult;
  baseline?: WatchBaseline;
  answer?: string;
  failed: boolean;
  skipped?: boolean;
  outage?: ReplyFailure;
};

export type RunMemory = Pick<TaskState, "baseline" | "earlierRuns" | "events">;

export type RunHooks = {
  onChat(chatId: string): void;
  onTab(tabId: number | undefined): void;
};

const OUTCOME_STATUS: Record<TaskOutcome["outcome"], TaskResultStatus> = {
  report: TASK_RESULT.reported,
  nothing: TASK_RESULT.nothing,
  met: TASK_RESULT.met,
  notMet: TASK_RESULT.notMet,
};

function firstLine(text: string) {
  const line = text.replace(/\s+/g, " ").trim();
  return line.length > TASK_LIMITS.summaryChars
    ? `${line.slice(0, TASK_LIMITS.summaryChars - 1)}…`
    : line;
}

async function runAgent(
  task: ScheduledTask,
  memory: RunMemory,
  instruction: (brief: RunBrief) => string,
  hooks: RunHooks,
  tabId?: number,
): Promise<RunOutcome> {
  const agent = resolveAgent(await storage.agents.get(), task.agentId);
  const readOnly = task.readOnly === true;
  let reported: TaskOutcome | undefined;
  let question: string | undefined;
  const run = await runBackgroundChat({
    agent,
    content: task.prompt,
    instruction: instruction({
      task,
      readOnly,
      earlierRuns: memory.earlierRuns,
    }),
    title: task.title,
    link: { kind: "normal", taskId: task.id },
    tabId,
    depth: 0,
    unattended: {
      readOnly,
      needsUser: (text) => (question ??= text),
      report: (outcome) => (reported = outcome),
    },
    messageMetadata: { taskId: task.id },
    onStart: hooks.onChat,
  });
  await closeAgentTabs({ chatId: run.chatId });
  const at = Date.now();
  if (question !== undefined)
    return {
      failed: false,
      answer: run.answer,
      result: {
        status: TASK_RESULT.needsUser,
        at,
        chatId: run.chatId,
        summary: firstLine(run.answer) || firstLine(question),
      },
    };
  if (run.error && !run.answer && run.failure)
    return {
      ...skippedRun(),
      outage: run.failure,
      result: { status: TASK_RESULT.unchanged, at, chatId: run.chatId },
    };
  if (run.error && !run.answer && (await pageUnreachable(tabId)))
    return skippedRun();
  if (run.error && !run.answer)
    return {
      failed: true,
      result: {
        status: TASK_RESULT.failed,
        at,
        chatId: run.chatId,
        summary: firstLine(run.error),
      },
    };
  const verdict = reported && !run.error ? reported : undefined;
  return {
    failed: false,
    answer: run.answer,
    result: {
      status: verdict ? OUTCOME_STATUS[verdict.outcome] : TASK_RESULT.answered,
      at,
      chatId: run.chatId,
      summary: verdict?.summary || firstLine(run.answer),
    },
  };
}

export const taskRunner = {
  runTimeTask: (task: ScheduledTask, memory: RunMemory, hooks: RunHooks) =>
    runTimeTask(task, memory, hooks),
  runWatch: (task: ScheduledTask, memory: RunMemory, hooks: RunHooks) =>
    runWatch(task, memory, hooks),
  runEventTask: (task: ScheduledTask, memory: RunMemory, hooks: RunHooks) =>
    runEventTask(task, memory, hooks),
};

function skippedRun(): RunOutcome {
  return {
    failed: false,
    skipped: true,
    result: { status: TASK_RESULT.unchanged, at: Date.now() },
  };
}

export async function runTimeTask(
  task: ScheduledTask,
  memory: RunMemory,
  hooks: RunHooks,
) {
  if (await pageUnreachable()) return skippedRun();
  return runAgent(task, memory, timeTaskInstruction, hooks);
}

async function openTab(tabId: number | undefined) {
  if (tabId === undefined) return undefined;
  const tab = await getBrowserApi()
    .tabs.get(tabId)
    .catch(() => undefined);
  return tab?.id;
}

export async function runEventTask(
  task: ScheduledTask,
  memory: RunMemory,
  hooks: RunHooks,
) {
  const events = memory.events?.recent ?? [];
  const page = events.findLast(
    (event) => event.kind === "pageLoaded" && event.tabId !== undefined,
  );
  const tabId = await openTab(page?.tabId);
  if (await pageUnreachable(tabId)) return skippedRun();
  return runAgent(
    task,
    memory,
    (brief) => eventInstruction(brief, memory.events, tabId),
    hooks,
    tabId,
  );
}

export async function runWatch(
  task: ScheduledTask,
  memory: RunMemory,
  hooks: RunHooks,
): Promise<RunOutcome> {
  const { trigger } = task;
  if (trigger.kind !== "watch") throw new Error("Not a watch.");
  let tabId: number | undefined;
  try {
    tabId = await openTaskTab(task.id, trigger.url);
    hooks.onTab(tabId);
    if (await pageUnreachable(tabId)) return skippedRun();
    const text = await readWatchedText(tabId, trigger).catch(
      async (error: unknown) => {
        if (await pageUnreachable(tabId)) return undefined;
        throw error;
      },
    );
    if (text === undefined) return skippedRun();
    return await judgeWatch(task, memory, text, tabId, hooks);
  } finally {
    await closeTaskTab(tabId);
    await closeAgentTabs(taskTabOwner(task.id));
    hooks.onTab(undefined);
  }
}

export async function judgeWatch(
  task: ScheduledTask,
  memory: RunMemory,
  text: string,
  tabId: number,
  hooks: RunHooks,
): Promise<RunOutcome> {
  const { trigger } = task;
  if (trigger.kind !== "watch") throw new Error("Not a watch.");
  const { baseline } = memory;
  const current = await observation(text, Date.now());
  const check = compareWithBaseline(
    baseline,
    current,
    normalizeWatchedText(text),
  );
  if (check.kind === "unchanged")
    return {
      failed: false,
      baseline,
      result: { status: TASK_RESULT.unchanged, at: Date.now() },
    };
  const outcome = await runAgent(
    task,
    memory,
    (brief) => watchInstruction(brief, trigger.url, check, current.text),
    hooks,
    tabId,
  );
  return outcome.failed || outcome.skipped
    ? outcome
    : { ...outcome, baseline: current };
}
