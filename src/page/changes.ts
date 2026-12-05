import { describe } from "./step-result";
import { CONTROL_CANDIDATES, isHidden, isInteractive } from "./dom";
import { renderLines } from "../shared/snapshot-lines";
import { snapshotLines } from "./snapshot";
import {
  beginTexts,
  changedSinceBegin,
  settle,
  textChanges,
  type PageTexts,
} from "./text-changes";

let baseline:
  | {
      controls: Set<Element>;
      dialogs: Set<Element>;
      height: number;
      texts: PageTexts;
    }
  | undefined;

const DIALOGS =
  "dialog[open],[role=dialog],[role=alertdialog],[aria-modal=true]";
const DIALOG_SNAPSHOT = { mode: "page", itemCap: 20, maxChars: 2_000 } as const;
const HEIGHT_CHANGE_PX = 40;
const LINE_MAX_CHARS = 300;
const GONE_NAMED = 5;

export type ChangeLimits = { controls: number; texts: number };

export const CHANGE_LIMITS = {
  whole: { controls: 15, texts: 8 },
  step: { controls: 5, texts: 4 },
} as const;

function visibleControls() {
  return new Set(
    Array.from(document.querySelectorAll(CONTROL_CANDIDATES)).filter(
      (element) => {
        if (!isInteractive(element) || isHidden(element)) return false;
        const rect = element.getBoundingClientRect();
        return rect.bottom >= 0 && rect.top <= innerHeight;
      },
    ),
  );
}

function openDialogs() {
  return new Set(
    Array.from(document.querySelectorAll(DIALOGS)).filter(
      (element) => !isHidden(element),
    ),
  );
}

export function hasBaseline() {
  return !!baseline;
}

export function beginChanges() {
  baseline = {
    controls: visibleControls(),
    dialogs: openDialogs(),
    height: document.documentElement.scrollHeight,
    texts: beginTexts(),
  };
}

export async function stepChanges(limits: ChangeLimits) {
  await settle();
  const changes = collectChanges(limits);
  beginChanges();
  return changes;
}

export async function settledChanges(limits: ChangeLimits) {
  await settle();
  return collectChanges(limits);
}

export function collectChanges(limits: ChangeLimits = CHANGE_LIMITS.whole) {
  if (!baseline)
    return {
      lines: [] as string[],
      notes: [] as string[],
      fresh: true,
      mutated: false,
    };
  const mutated = changedSinceBegin();
  const before = baseline;
  baseline = undefined;
  const lines: string[] = [];
  const opened = [...openDialogs()].filter(
    (dialog) => !before.dialogs.has(dialog),
  );
  for (const dialog of opened) {
    lines.push(
      "Dialog opened:",
      renderLines(snapshotLines(dialog, DIALOG_SNAPSHOT)),
    );
  }
  const height = document.documentElement.scrollHeight;
  if (Math.abs(height - before.height) > HEIGHT_CHANGE_PX)
    lines.push(
      `Page height ${before.height} → ${height}px (content ${height > before.height ? "added" : "removed"}).`,
    );
  const now = visibleControls();
  const added = [...now].filter((element) => !before.controls.has(element));
  const removed = [...before.controls].filter(
    (element) =>
      !now.has(element) && (!element.isConnected || isHidden(element)),
  );
  if (added.length) {
    lines.push(`New in view (${added.length}):`);
    for (const element of added.slice(0, limits.controls))
      lines.push(
        ...snapshotLines(element, { mode: "page", maxChars: LINE_MAX_CHARS })
          .lines.slice(0, 1)
          .map((line) => line.text),
      );
    if (added.length > limits.controls)
      lines.push(
        `- … ${added.length - limits.controls} more (take a snapshot)`,
      );
  }
  if (removed.length)
    lines.push(
      `Gone (${removed.length}): ${removed.slice(0, GONE_NAMED).map(describe).join(", ")}${removed.length > GONE_NAMED ? ", …" : ""}`,
    );
  const text = textChanges(before.texts, opened, limits.texts);
  lines.push(...text.lines);
  const notes: string[] = [];
  const active = document.activeElement;
  if (active && active !== document.body && isInteractive(active))
    notes.push(
      `Focused: ${snapshotLines(active, { mode: "page", maxChars: LINE_MAX_CHARS }).lines[0]?.text.slice(2) || describe(active)}`,
    );
  notes.push(...text.ticking);
  return { lines, notes, fresh: false, mutated };
}
