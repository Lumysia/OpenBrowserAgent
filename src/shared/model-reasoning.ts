import type { ModelThinkingLevel } from "@earendil-works/pi-ai";
import { THINKING_LEVELS } from "@earendil-works/pi-ai/providers/model-schema";
import { recordOf } from "./values";

const LEVEL_LIST_PATHS = [
  ["reasoning_levels"],
  ["supported_reasoning_levels"],
  ["reasoning_effort_levels"],
  ["reasoning", "supported_efforts"],
  ["capabilities", "supports", "reasoning_effort"],
];

const EFFORT_SUPPORT_PATH = ["capabilities", "effort"];

const NO_REASONING_NAME = "none";

export function readReasoningLevels(model: unknown): {
  reasoningLevels?: ModelThinkingLevel[];
} {
  const reasoningLevels = [
    ...LEVEL_LIST_PATHS.map((path) => listedNames(valueAt(model, path))),
    supportedNames(valueAt(model, EFFORT_SUPPORT_PATH)),
  ]
    .map(toLevels)
    .find((levels) => levels.length);
  return reasoningLevels ? { reasoningLevels } : {};
}

function valueAt(model: unknown, path: string[]) {
  return path.reduce<unknown>((value, key) => recordOf(value)[key], model);
}

function listedNames(value: unknown): unknown[] {
  return Array.isArray(value)
    ? value.map((item) =>
        typeof item === "string" ? item : recordOf(item).effort,
      )
    : [];
}

function supportedNames(value: unknown): unknown[] {
  return Object.entries(recordOf(value)).flatMap(([name, support]) =>
    recordOf(support).supported === true ? [name] : [],
  );
}

function toLevels(names: unknown[]): ModelThinkingLevel[] {
  return [
    ...(names.includes(NO_REASONING_NAME) ? ["off" as const] : []),
    ...THINKING_LEVELS.filter((level) => names.includes(level)),
  ];
}
