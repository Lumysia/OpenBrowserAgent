import { clampInt, trimmedString } from "../../shared/values";
import { delay } from "../../shared/cancellation";
import { areCdpAvailable } from "../../shared/runtime-capabilities";
import type { CdpSend } from "../cdp";
import { takeBlockedPicker, withoutFilePicker } from "../picker-guard";
import { FILE_PICKER_REFUSAL } from "../../shared/file-picker";
import { callFrames, callPage, type PageTarget } from "../page-agent";
import { pageFrames } from "../page-frames";
import { frameAtPoint, pointInTop, refTarget } from "../frame-points";
import { frameOfRef, TOP_FRAME_ID } from "../../shared/page-refs";
import { dialogAnswer, dialogStep } from "./act-dialogs";
import { CDP_MODIFIER_BITS, parseKeyChord } from "../../shared/keys";

export type Step = Record<string, unknown> & { action: string };
export type StepOutcome = { error?: string; note?: string };

export const STEP_SETTLE_MS = 120;
const POINTER_ACTIONS = new Set(["click", "hover", "scroll", "drag"]);
const WHEEL_SHARE = 0.8;
const WAIT_DEFAULT_MS = 1_000;
const WAIT_MAX_MS = 10_000;
export const NO_DEBUGGER =
  "Real input needs the Chrome debugger, which this browser lacks.";

export function stepLabel(step: Step) {
  const target = step.ref
    ? ` ${step.ref}`
    : step.x !== undefined
      ? ` at ${step.x},${step.y}`
      : "";
  const trusted = step.trusted === true ? " (trusted)" : "";
  if (step.action === "type")
    return `type${target} "${String(step.text ?? "").slice(0, 40)}"`;
  if (step.action === "press")
    return `press ${step.key || "Enter"}${target}${trusted}`;
  if (step.action === "select")
    return `select${target} "${step.value ?? step.text ?? ""}"`;
  if (step.action === "wait")
    return step.text
      ? `wait for "${step.text}"`
      : `wait ${step.ms || WAIT_DEFAULT_MS}ms`;
  if (step.action === "drag") return `drag${target} to ${step.to}`;
  if (step.action === "scroll")
    return `scroll${target}${step.direction ? ` ${step.direction}` : ""}`;
  if (step.action === "dialog") return `dialog ${dialogAnswer(step)}`;
  if (step.action === "click" && step.double === true)
    return `double-click${target}${trusted}`;
  return `${step.action}${target}${trusted}`;
}

export async function runStep(
  tabId: number,
  step: Step,
  signal?: AbortSignal,
): Promise<StepOutcome> {
  if (step.action === "wait")
    return { error: await waitStep(tabId, step, signal) };
  if (step.action === "dialog") return dialogStep(tabId, step, signal);
  const atPoint = !step.ref && step.x !== undefined;
  const pointer =
    POINTER_ACTIONS.has(step.action) &&
    !(step.action === "scroll" && !step.direction);
  if (
    pointer &&
    (step.trusted === true || (atPoint && areCdpAvailable())) &&
    (step.ref || atPoint)
  )
    return { error: await trustedPointer(tabId, step, signal) };
  if (step.trusted === true && step.action === "press")
    return { error: await trustedKey(tabId, step, signal) };
  const placed = await placedStep(tabId, step, signal);
  if ("error" in placed) return placed;
  const { value } = await callPage<{
    ok: boolean;
    error?: string;
    note?: string;
    trusted?: boolean;
  }>(placed.target, "step", { step: placed.step }, signal);
  if (value.trusted) return { error: await trustedType(tabId, step, signal) };
  return { error: value.ok ? undefined : value.error, note: value.note };
}

async function placedStep(
  tabId: number,
  step: Step,
  signal?: AbortSignal,
): Promise<{ target: PageTarget; step: Step } | { error: string }> {
  if (step.ref || step.x === undefined) {
    const target = refTarget(tabId, step.ref);
    if (step.to && frameOfRef(step.to) !== frameOfRef(step.ref))
      return {
        error:
          "These refs are in different frames; drag between them with trusted: true.",
      };
    return { target, step };
  }
  const at = await frameAtPoint(
    tabId,
    { x: Number(step.x), y: Number(step.y) },
    signal,
  );
  const shift = { x: at.x - Number(step.x), y: at.y - Number(step.y) };
  return {
    target: { tabId, frameId: at.frameId },
    step: {
      ...step,
      x: at.x,
      y: at.y,
      ...(step.toX !== undefined && {
        toX: Number(step.toX) + shift.x,
        toY: Number(step.toY) + shift.y,
      }),
    },
  };
}

async function waitStep(tabId: number, step: Step, signal?: AbortSignal) {
  const ms = clampInt(step.ms, {
    fallback: WAIT_DEFAULT_MS,
    min: 0,
    max: WAIT_MAX_MS,
  });
  const text = trimmedString(step.text);
  if (!text) {
    await delay(ms, signal);
    return undefined;
  }
  const limit = Number(step.ms) ? ms : 5_000;
  const end = Date.now() + limit;
  while (Date.now() < end) {
    const frames = await callFrames(
      tabId,
      (await pageFrames(tabId)).map(({ frameId }) => ({
        frameId,
        optional: frameId !== TOP_FRAME_ID,
      })),
      "hasText",
      { text },
      signal,
    );
    if (frames.some((frame) => frame.value === true)) return undefined;
    await delay(250, signal);
  }
  return `"${text}" did not appear within ${limit / 1000} s.`;
}

async function withInput(
  tabId: number,
  step: Step,
  input: (send: CdpSend) => Promise<unknown>,
  signal?: AbortSignal,
) {
  takeBlockedPicker(tabId);
  await withoutFilePicker(
    tabId,
    async (send) => {
      await send("Emulation.setFocusEmulationEnabled", { enabled: true });
      try {
        await input(send);
      } finally {
        await send("Emulation.setFocusEmulationEnabled", {
          enabled: false,
        }).catch(() => undefined);
      }
    },
    signal,
  );
  await delay(STEP_SETTLE_MS, signal);
  if (takeBlockedPicker(tabId))
    return `This ${step.action === "click" ? "click" : "step"} ${FILE_PICKER_REFUSAL}`;
  return undefined;
}

async function trustedType(tabId: number, step: Step, signal?: AbortSignal) {
  if (!areCdpAvailable())
    return `This editor ignores page-script typing. ${NO_DEBUGGER}`;
  const text = String(step.text ?? "");
  const target = refTarget(tabId, step.ref);
  await callPage(
    target,
    "prepareTrusted",
    { ref: step.ref, clear: step.clear !== false },
    signal,
  );
  const blocked = await withInput(
    tabId,
    step,
    (send) => send("Input.insertText", { text }),
    signal,
  );
  if (blocked) return blocked;
  const { value } = await callPage<string>(
    target,
    "editableText",
    { ref: step.ref },
    signal,
  );
  if (!value.includes(text.replace(/\s+/g, " ").trim()))
    return `The editor did not accept the text (it now shows "${value.slice(0, 80)}").`;
  if (step.submit === true) {
    const result = await callPage<{ ok: boolean; error?: string }>(
      target,
      "step",
      { step: { action: "press", ref: step.ref, key: "Enter" } },
      signal,
    );
    if (!result.value.ok) return result.value.error;
  }
  return undefined;
}

async function trustedPointer(tabId: number, step: Step, signal?: AbortSignal) {
  if (!areCdpAvailable()) return NO_DEBUGGER;
  const point = step.ref
    ? await refPoint(tabId, String(step.ref), step.force === true, signal)
    : { x: Number(step.x), y: Number(step.y) };
  if ("error" in point && point.error) return point.error;
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y))
    return "Give a ref, or x and y in viewport pixels (from a screenshot).";
  const to =
    step.action === "drag" ? await dragEnd(tabId, step, signal) : undefined;
  if (to && "error" in to) return to.error;
  return pointerInput(tabId, step, point, to, signal);
}

function pointerInput(
  tabId: number,
  step: Step,
  point: { x: number; y: number },
  to: { x: number; y: number } | undefined,
  signal?: AbortSignal,
) {
  return withInput(
    tabId,
    step,
    async (send) => {
      await mouse(send, "mouseMoved", point);
      if (step.action === "hover") return;
      if (step.action === "scroll") {
        const { height } = await viewportSize(send);
        const sign =
          step.direction === "up" || step.direction === "top" ? -1 : 1;
        const far = step.direction === "top" || step.direction === "bottom";
        await mouse(send, "mouseWheel", point, {
          deltaX: 0,
          deltaY: sign * (far ? 1e6 : Math.round(height * WHEEL_SHARE)),
        });
        return;
      }
      if (to) {
        await mouse(send, "mousePressed", point, {
          button: "left",
          buttons: 1,
          clickCount: 1,
        });
        await mouse(send, "mouseMoved", to, { button: "left", buttons: 1 });
        await mouse(send, "mouseReleased", to, {
          button: "left",
          buttons: 0,
          clickCount: 1,
        });
        return;
      }
      for (let clicks = 1; clicks <= (step.double === true ? 2 : 1); clicks++) {
        const button = { button: "left", clickCount: clicks };
        await mouse(send, "mousePressed", point, { ...button, buttons: 1 });
        await mouse(send, "mouseReleased", point, { ...button, buttons: 0 });
      }
    },
    signal,
  );
}

async function dragEnd(
  tabId: number,
  step: Step,
  signal?: AbortSignal,
): Promise<{ x: number; y: number } | { error: string }> {
  if (step.toX !== undefined)
    return { x: Number(step.toX), y: Number(step.toY) };
  if (!step.to) return { error: "A drag needs to (a ref) or toX and toY." };
  const value = await refPoint(
    tabId,
    String(step.to),
    step.force === true,
    signal,
    false,
  );
  return value.error ? { error: value.error } : value;
}

async function refPoint(
  tabId: number,
  ref: string,
  force: boolean,
  signal?: AbortSignal,
  scroll = true,
) {
  const target = refTarget(tabId, ref);
  const { value } = await callPage<{ x: number; y: number; error?: string }>(
    target,
    "inputPoint",
    { ref, pointer: true, force, scroll },
    signal,
  );
  if (value.error || typeof target === "number") return value;
  return pointInTop(tabId, target.frameId, value, { force }, signal);
}

async function viewportSize(send: CdpSend) {
  const metrics = (await send("Page.getLayoutMetrics")) as {
    cssVisualViewport?: { clientHeight?: number };
  };
  return { height: metrics.cssVisualViewport?.clientHeight || 800 };
}

function mouse(
  send: CdpSend,
  type: string,
  point: { x: number; y: number },
  extra: Record<string, unknown> = {},
) {
  return send("Input.dispatchMouseEvent", { type, ...point, ...extra });
}

async function trustedKey(tabId: number, step: Step, signal?: AbortSignal) {
  if (!areCdpAvailable()) return NO_DEBUGGER;
  if (step.ref)
    await callPage(
      refTarget(tabId, step.ref),
      "inputPoint",
      { ref: step.ref, focus: true },
      signal,
    );
  const chord = parseKeyChord(String(step.key || "Enter"));
  const { key } = chord;
  const modifiers = [...chord.modifiers].reduce(
    (bits, modifier) => bits | CDP_MODIFIER_BITS[modifier],
    0,
  );
  const event = {
    key,
    code: chord.code,
    modifiers,
    windowsVirtualKeyCode: chord.keyCode,
  };
  const text =
    key === "Enter" ? "\r" : key.length === 1 && !(modifiers & 6) ? key : "";
  return withInput(
    tabId,
    step,
    async (send) => {
      await send("Input.dispatchKeyEvent", {
        type: "keyDown",
        ...event,
        ...(text ? { text } : {}),
      });
      await send("Input.dispatchKeyEvent", { type: "keyUp", ...event });
    },
    signal,
  );
}
