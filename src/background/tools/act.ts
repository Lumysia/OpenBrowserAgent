import { delay } from "../../shared/cancellation";
import { getBrowserApi } from "../../shared/browser-api";
import { TOOL_NAME } from "../../shared/tool-names";
import { adoptAgentTab } from "../agent-tabs";
import {
  downloadsStartedSince,
  startedDownloadLines,
} from "../downloads/page-downloads";
import { callPage, pageTab, PageError } from "../page-agent";
import { RUN_TAB_ID_PARAM } from "../run-tab";
import { watchOpenedTabs } from "../user-focus";
import {
  dialogLines,
  endDialogs,
  runStep,
  STEP_SETTLE_MS,
  stepLabel,
  watchDialogs,
  type Step,
  type StepOutcome,
} from "./act-steps";
import { CONTEXT_POLICY, tokenChars } from "../context/policy";
import {
  inertLine,
  pageOutcomeLines,
  stepReportLines,
  type StepReport,
} from "./act-report";
import { areCdpAvailable } from "../../shared/runtime-capabilities";
import { refuseUnconfirmedSubmit } from "./check-submit";
import { uploadStep, UPLOAD_SOURCES_HELP } from "./act-upload";
import { pageHeader } from "./page";
import { tabLine, waitTabComplete } from "./tabs";
import { errorMessage } from "../../shared/error-message";
import { fail, schema, type ToolDefinition } from "./types";

const BATCH_SETTLE_MS = 300;
const MAX_STEPS = 30;

const ACTIONS = [
  "click",
  "type",
  "press",
  "select",
  "hover",
  "scroll",
  "wait",
  "drag",
  "dialog",
  "upload",
];

const SELF_EVIDENT_ACTIONS = new Set([
  "upload",
  "scroll",
  "wait",
  "dialog",
  "type",
  "select",
]);

const pageUrl = (url: string) => url.split("#")[0];

type PageChanges = {
  lines: string[];
  notes?: string[];
  fresh?: boolean;
  mutated?: boolean;
};

async function pageChanges(
  tabId: number,
  method: "stepChanges" | "changes",
  args: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<PageChanges> {
  try {
    return (await callPage<PageChanges>(tabId, method, args, signal)).value;
  } catch (error) {
    signal?.throwIfAborted();
    return {
      lines: [`(Could not read changes: ${errorMessage(error)})`],
      mutated: true,
    };
  }
}

export const actTool: ToolDefinition = {
  name: TOOL_NAME.act,
  effects: "act",
  group: "browser",
  timeoutMs: 120_000,
  summary: "Click, type, select, press keys, scroll on a page",
  description:
    "Run steps on a page in order, by snapshot ref or x,y viewport pixels from a screenshot: click (double for a double-click), type (text; clear defaults to true; submit presses Enter), press (key like Enter, Escape, F5 or Control+A; ControlOrMeta is Meta on macOS; ref optional), select (value or option text of a select), hover, scroll (ref, or direction up/down/top/bottom; scrolls the element that really scrolls), wait (ms, or text to wait for), drag (ref or x,y to ref 'to' or toX,toY), upload (files into a file input; clicking one is refused because it opens the user's file picker), dialog (value accept or dismiss, text for a prompt: how JavaScript dialogs opened by later steps are answered; without it they are dismissed and reported). trusted: true sends real mouse or keyboard input for click, hover, scroll, drag and press when the page ignores the normal ones (x,y uses it when it can). Click, hover and drag on an element another one covers (a banner, an overlay) fail and name the cover: close it, or act on it; force: true acts on the covered element anyway, only for a cover you know is decorative. Stops at the first failing step. Returns what changed (navigation, new or gone controls, dialogs, new or changed text), with several steps under each step that changed something, and says when a step had no effect; regions that change on their own are not counted.",
  parameters: schema(
    {
      tabId: RUN_TAB_ID_PARAM,
      snapshot: {
        type: "boolean",
        description:
          "Also return a short snapshot of the viewport after the steps, instead of a separate snapshot call.",
      },
      steps: {
        type: "array",
        minItems: 1,
        items: schema(
          {
            action: { type: "string", enum: ACTIONS },
            ref: { type: "string" },
            text: { type: "string" },
            key: { type: "string" },
            value: { type: "string" },
            to: { type: "string" },
            direction: {
              type: "string",
              enum: ["up", "down", "top", "bottom"],
            },
            ms: { type: "number" },
            clear: { type: "boolean" },
            submit: { type: "boolean" },
            double: { type: "boolean" },
            trusted: { type: "boolean" },
            force: { type: "boolean" },
            x: { type: "number" },
            y: { type: "number" },
            toX: { type: "number" },
            toY: { type: "number" },
            files: {
              type: "array",
              items: { type: "string" },
              description: `For upload: ${UPLOAD_SOURCES_HELP}.`,
            },
          },
          ["action"],
        ),
      },
    },
    ["steps"],
  ),
  async execute(input, { run, signal }) {
    const steps = (Array.isArray(input.steps) ? input.steps : []).filter(
      (step): step is Step =>
        !!step &&
        typeof step === "object" &&
        typeof (step as Step).action === "string",
    );
    if (!steps.length)
      return fail(
        "steps is required: a list like [{action:'click', ref:'e12'}].",
      );
    if (steps.length > MAX_STEPS)
      return fail(`At most ${MAX_STEPS} steps per call.`);
    const api = getBrowserApi();
    const tab = await pageTab(run.tab, input.tabId);
    let opened: number[] = [];
    const done: string[] = [];
    let failure = "";
    let navigated = false;
    let lastRun = 0;
    const multi = steps.length > 1;
    const reports: StepReport[] = [];
    const report = (index: number, changes: PageChanges) =>
      reports.push({
        index,
        label: stepLabel(steps[index]),
        action: steps[index].action,
        trusted: steps[index].trusted === true,
        lines: changes.lines,
        mutated: changes.mutated !== false,
      });
    const record = (index: number, step: Step, result: StepOutcome) => {
      if (result.error) {
        failure = `Step ${index + 1} (${stepLabel(step)}) failed: ${result.error}${index < steps.length - 1 ? " Later steps were not run." : ""}`;
        return false;
      }
      done.push(
        `${index + 1}. ${stepLabel(step)}${result.note ? ` (${result.note})` : ""}`,
      );
      return true;
    };
    const begin = async () => {
      await callPage(tab.id, "begin", {}, signal);
      await watchDialogs(tab.id, signal);
    };
    let first = 0;
    const since = Date.now();
    try {
      await begin();
    } catch (error) {
      if (!(error instanceof PageError) || steps[0].action !== "dialog")
        throw error;
      if (!record(0, steps[0], await runStep(tab.id, steps[0], signal)))
        return fail(`${pageHeader(tab)}\n${failure}`);
      first = 1;
      await delay(STEP_SETTLE_MS, signal);
      await begin();
    }
    const watch = await watchOpenedTabs(tab.id);
    try {
      for (const [index, step] of steps.entries()) {
        if (index < first) continue;
        let result: StepOutcome;
        try {
          const refused = await refuseUnconfirmedSubmit(
            run,
            tab.id,
            step,
            signal,
          );
          result = refused
            ? { error: refused }
            : step.action === "upload"
              ? await uploadStep(run, tab.id, step, signal)
              : await runStep(tab.id, step, signal);
        } catch (error) {
          if (!(error instanceof PageError)) signal?.throwIfAborted();
          result = { error: errorMessage(error) };
        }
        lastRun = index;
        if (!record(index, step, result)) break;
        await delay(STEP_SETTLE_MS, signal);
        const current = await api.tabs.get(tab.id);
        if (
          current.status === "loading" ||
          pageUrl(current.url || "") !== pageUrl(tab.url)
        ) {
          await waitTabComplete(tab.id, signal);
          const same = await callPage<boolean>(
            tab.id,
            "sameDocument",
            {},
            signal,
          )
            .then((reply) => reply.value)
            .catch(() => false);
          if (!same) {
            navigated = true;
            if (index < steps.length - 1)
              failure = `The page loaded a new document after step ${index + 1}; the remaining steps were not run because their refs belong to the old page.`;
            break;
          }
        }
        if (multi && index < steps.length - 1)
          report(index, await pageChanges(tab.id, "stepChanges", {}, signal));
      }
      await delay(BATCH_SETTLE_MS, signal);
    } finally {
      opened = await watch.stop();
    }
    const dialogs = dialogLines(
      await endDialogs(tab.id),
      steps.some((step) => step.action === "dialog"),
    );
    const lines = [pageHeader(tab)];
    if (done.length) lines.push(`Done: ${done.join("; ")}`);
    if (failure) lines.push(failure);
    lines.push(...dialogs);
    const after = await api.tabs.get(tab.id);
    let notes: string[] = [];
    let fresh = navigated;
    if (!navigated) {
      const final = await pageChanges(
        tab.id,
        "changes",
        { perStep: multi },
        signal,
      );
      notes = final.notes || [];
      fresh = !!final.fresh;
      if (!fresh) report(lastRun, final);
    }
    const openTabs: chrome.tabs.Tab[] = [];
    for (const id of opened) {
      const current = await api.tabs.get(id).catch(() => undefined);
      if (current) openTabs.push(current);
    }
    for (const current of openTabs) await adoptAgentTab(run, current);
    const downloads = await downloadsStartedSince(run, since, signal);
    const selfEvident = steps.some((step) =>
      SELF_EVIDENT_ACTIONS.has(step.action),
    );
    const url = after.url || "";
    const urlChanged = pageUrl(url) !== pageUrl(tab.url);
    const quiet =
      !fresh &&
      !urlChanged &&
      !dialogs.length &&
      !openTabs.length &&
      !downloads.length;
    const canTrust = areCdpAvailable();
    const perStep = multi ? stepReportLines(reports, { quiet, canTrust }) : [];
    const single = multi ? undefined : reports[0];
    const inert =
      single && quiet && !failure ? inertLine(single, canTrust) : undefined;
    lines.push(
      ...pageOutcomeLines({
        newPage: fresh,
        loading: after.status === "loading",
        pendingUrl:
          after.pendingUrl && pageUrl(after.pendingUrl) !== pageUrl(url)
            ? after.pendingUrl
            : undefined,
        urlChanged,
        title: after.title,
        url,
        changes: single?.lines || [],
        otherwiseReported:
          !!failure ||
          !!dialogs.length ||
          !!openTabs.length ||
          !!downloads.length ||
          !!perStep.length ||
          selfEvident,
        inert,
      }),
      ...perStep,
      ...openTabs.map(
        (current) =>
          `Opened new ${tabLine(current, { mine: true }).slice(2)}. Pass its tabId to work on it.`,
      ),
      ...startedDownloadLines(downloads),
      ...notes,
    );
    if (input.snapshot === true)
      lines.push(await viewportSnapshot(tab.id, signal));
    return {
      text: lines.join("\n"),
      details: {
        tabId: tab.id,
        steps: steps.length,
        done: done.length,
        ...(downloads.length ? { downloads } : {}),
        ...(failure ? { error: failure } : {}),
      },
      isError: !!failure,
    };
  },
};

async function viewportSnapshot(tabId: number, signal?: AbortSignal) {
  const maxChars = tokenChars(CONTEXT_POLICY.actSnapshotTokens);
  try {
    const { value } = await callPage<{ text: string }>(
      tabId,
      TOOL_NAME.snapshot,
      {
        scope: "viewport",
        capChars: maxChars,
        maxChars,
        itemCap: CONTEXT_POLICY.actSnapshotItems,
      },
      signal,
    );
    return `Snapshot:\n${value.text}`;
  } catch (error) {
    signal?.throwIfAborted();
    return `(Could not take a snapshot: ${errorMessage(error)})`;
  }
}
