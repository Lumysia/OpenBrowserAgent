import { formatCount, languageOf, type Messages } from "../../src/shared/i18n";
import type { Plural } from "../../src/shared/plural";
import { TOOL_NAME } from "../../src/shared/tool-names";
import type { ChatPart } from "../../src/shared/types";
import { stringValue, type ToolRecord } from "./tool-detail-format";

export const RUN_SUMMARY_PHRASES = 3;

type ActSteps = Messages["display"]["toolSteps"]["actSteps"];
type RunSummary = Messages["display"]["toolSteps"]["runSummary"];
type RunKind = keyof RunSummary;
type Tally = Map<string, { message: Plural; count: number; last: boolean }>;
type RunCount = { kind: RunKind; count?: number; distinct?: string[] };

const PAGE_SOURCE = /^(tab(:|$)|https?:)/i;
const VISITED_SOURCE = "visited";

const TAB_KINDS: Partial<Record<string, RunKind>> = {
  open: "tabsOpen",
  navigate: "tabsNavigate",
  close: "tabsClose",
};

const RUN_COUNTS: Partial<Record<string, (input: ToolRecord) => RunCount[]>> = {
  [TOOL_NAME.tabs]: (input) => [
    { kind: TAB_KINDS[stringValue(input.action)] || "tabs" },
  ],
  [TOOL_NAME.read]: (input) => {
    const sources = Array.isArray(input.sources)
      ? input.sources.map(stringValue).filter(Boolean)
      : [stringValue(input.source) || "tab"];
    const pages = sources.filter((source) => PAGE_SOURCE.test(source));
    const files = sources.filter(
      (source) => !PAGE_SOURCE.test(source) && source !== VISITED_SOURCE,
    );
    return [
      { kind: "readPages", distinct: pages },
      { kind: "readFiles", distinct: files },
    ];
  },
  [TOOL_NAME.toolSearch]: (input) => [
    {
      kind: TOOL_NAME.toolSearch,
      count: Array.isArray(input.names) ? input.names.length || 1 : 1,
    },
  ],
};

export function actStepsSummary(steps: unknown[], t: Messages) {
  const counts: Tally = new Map();
  countActSteps(counts, steps, t);
  const text = phrases(counts).join(t.display.toolSteps.actStepSeparator);
  return text.charAt(0).toLocaleUpperCase(languageOf(t)) + text.slice(1);
}

export function toolRunSummary(
  calls: Array<{ name: string; part: ChatPart }>,
  t: Messages,
) {
  const messages: RunSummary = t.display.toolSteps.runSummary;
  const counts: Tally = new Map();
  const seen = new Map<string, Set<string>>();
  for (const { name, part } of calls) {
    const input = (part.input || {}) as ToolRecord;
    const output = (part.output || {}) as ToolRecord;
    if (name === TOOL_NAME.act && Array.isArray(input.steps)) {
      const done =
        typeof output.done === "number"
          ? input.steps.slice(0, output.done)
          : input.steps;
      if (countActSteps(counts, done, t)) continue;
    }
    const known = Object.hasOwn(messages, name) && name !== "other";
    const runCounts = RUN_COUNTS[name]?.(input) || [
      { kind: known ? (name as RunKind) : "other" },
    ];
    for (const { kind, count = 1, distinct } of runCounts) {
      const values = seen.get(kind) || new Set<string>();
      seen.set(kind, values);
      const fresh = distinct?.filter((value) => !values.has(value));
      fresh?.forEach((value) => values.add(value));
      const amount = fresh ? fresh.length : count;
      if (amount)
        add(counts, `tool:${kind}`, messages[kind], amount, kind === "other");
    }
  }
  return phrases(counts, true)
    .slice(0, RUN_SUMMARY_PHRASES)
    .join(t.display.toolSteps.actStepSeparator);
}

function countActSteps(counts: Tally, steps: unknown[], t: Messages) {
  const messages: ActSteps = t.display.toolSteps.actSteps;
  for (const step of steps) {
    const action = stringValue((step as { action?: unknown })?.action);
    const kind =
      action && action !== "other" && Object.hasOwn(messages, action)
        ? (action as keyof ActSteps)
        : "other";
    add(counts, `act:${kind}`, messages[kind], 1, kind === "other");
  }
  return steps.length > 0;
}

function add(
  counts: Tally,
  key: string,
  message: Plural,
  count: number,
  last: boolean,
) {
  const entry = counts.get(key);
  if (entry) entry.count += count;
  else counts.set(key, { message, count, last });
}

function phrases(counts: Tally, byCount = false) {
  return [...counts.values()]
    .sort(
      (a, b) =>
        Number(a.last) - Number(b.last) || (byCount ? b.count - a.count : 0),
    )
    .map(({ message, count }) => formatCount(message, count));
}
