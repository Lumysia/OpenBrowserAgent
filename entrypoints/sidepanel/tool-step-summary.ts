import { formatCount, languageOf, type Messages } from "../../src/shared/i18n";
import type { Plural } from "../../src/shared/plural";
import { TOOL_NAME } from "../../src/shared/tool-names";
import type { ChatPart } from "../../src/shared/types";
import { stringValue } from "./tool-detail-format";

type ActSteps = Messages["display"]["toolSteps"]["actSteps"];
type RunSummary = Messages["display"]["toolSteps"]["runSummary"];
type Tally = Map<string, { message: Plural; count: number; last: boolean }>;

export function actStepsSummary(steps: unknown[], t: Messages) {
  const counts: Tally = new Map();
  countActSteps(counts, steps, t);
  return sentence(counts, t);
}

export function toolRunSummary(
  calls: Array<{ name: string; part: ChatPart }>,
  t: Messages,
) {
  const messages: RunSummary = t.display.toolSteps.runSummary;
  const counts: Tally = new Map();
  const seen = new Map<string, Set<string>>();
  for (const { name, part } of calls) {
    const input = (part.input || {}) as Record<string, unknown>;
    const output = (part.output || {}) as Record<string, unknown>;
    if (name === TOOL_NAME.act && Array.isArray(input.steps)) {
      const done =
        typeof output.done === "number"
          ? input.steps.slice(0, output.done)
          : input.steps;
      if (countActSteps(counts, done, t)) continue;
    }
    const known = Object.hasOwn(messages, name) && name !== "other";
    const kind = known ? (name as keyof RunSummary) : "other";
    const distinct = DISTINCT_BY[name]?.(input);
    if (distinct !== undefined) {
      const values = seen.get(name) || new Set<string>();
      seen.set(name, values);
      if (values.has(distinct)) continue;
      values.add(distinct);
    }
    add(counts, `tool:${kind}`, messages[kind], 1, kind === "other");
  }
  return sentence(counts, t, true);
}

const DISTINCT_BY: Partial<
  Record<string, (input: Record<string, unknown>) => string>
> = {
  [TOOL_NAME.read]: (input) => stringValue(input.source) || "tab",
};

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

function sentence(counts: Tally, t: Messages, byCount = false) {
  if (!counts.size) return "";
  const language = languageOf(t);
  const text = [...counts.values()]
    .sort(
      (a, b) =>
        Number(a.last) - Number(b.last) || (byCount ? b.count - a.count : 0),
    )
    .map(({ message, count }) => formatCount(message, count))
    .join(t.display.toolSteps.actStepSeparator);
  return text.charAt(0).toLocaleUpperCase(language) + text.slice(1);
}
