import type { Messages } from "../../src/shared/i18n";
import { cutText } from "../../src/shared/text-limit";

export type ToolRecord = Record<string, unknown>;

export type ToolStepState = "running" | "done" | "failed";

export type ToolStepOutcome = {
  title: string;
  failed?: boolean;
  description?: string;
};

export function shortValue(value: unknown, maxLength = 140) {
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return text.length > maxLength
    ? `${cutText(text, { maxChars: maxLength - 3 })}...`
    : text;
}

export function stringValue(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : "";
}

export function compactJoin(values: Array<string | undefined>) {
  return values.filter(Boolean).join(" · ");
}

export function actionLabel(action: unknown, t: Messages) {
  return knownLabel(t.display.toolSteps.actions, action);
}

export function knownLabel(labels: Record<string, string>, key: unknown) {
  const name = stringValue(key);
  return Object.hasOwn(labels, name) ? labels[name] : "";
}
