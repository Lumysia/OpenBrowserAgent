import { sendRuntimeRequest } from "../runtime-messages";
import type { TeachEvent, TeachStart, TeachUnrecorded } from "./types";

export const TEACH_MESSAGE = {
  start: "teach:start",
  stop: "teach:stop",
  discard: "teach:discard",
  deleteStep: "teach:deleteStep",
  markVaries: "teach:markVaries",
  keepExample: "teach:keepExample",
  rewrite: "teach:rewrite",
  save: "teach:save",
  openCheckTab: "teach:openCheckTab",
  event: "teach:event",
  unrecorded: "teach:unrecorded",
  pageStop: "teach:pageStop",
} as const;

export const TEACH_PAGE_MESSAGE = {
  example: "teach:page:example",
  redact: "teach:page:redact",
  end: "teach:page:end",
} as const;

type StepRef = { tabId: number; stepId: string };

export type TeachSave = {
  tabId: number;
  name: string;
  description: string;
  body: string;
};

export type TeachMessage =
  | ({ type: typeof TEACH_MESSAGE.start } & TeachStart)
  | { type: typeof TEACH_MESSAGE.stop; tabId: number }
  | { type: typeof TEACH_MESSAGE.discard; tabId: number }
  | ({ type: typeof TEACH_MESSAGE.deleteStep } & StepRef)
  | ({ type: typeof TEACH_MESSAGE.markVaries; varies: boolean } & StepRef)
  | ({ type: typeof TEACH_MESSAGE.keepExample; keep: boolean } & StepRef)
  | { type: typeof TEACH_MESSAGE.rewrite; tabId: number }
  | ({ type: typeof TEACH_MESSAGE.save } & TeachSave)
  | { type: typeof TEACH_MESSAGE.openCheckTab; skillId: string }
  | { type: typeof TEACH_MESSAGE.event; event: TeachEvent }
  | { type: typeof TEACH_MESSAGE.unrecorded; kind: keyof TeachUnrecorded }
  | { type: typeof TEACH_MESSAGE.pageStop };

const MESSAGE_TYPES = new Set<string>(Object.values(TEACH_MESSAGE));

export function isTeachMessage(message: unknown): message is TeachMessage {
  const type = (message as { type?: unknown } | undefined)?.type;
  return typeof type === "string" && MESSAGE_TYPES.has(type);
}

export function sendTeachMessage<T = unknown>(message: TeachMessage) {
  return sendRuntimeRequest<T>(message, "The background");
}

export type TeachSaved = { skillId: string; name: string };
