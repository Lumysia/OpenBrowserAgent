import { errorMessage } from "../shared/error-message";
import { isScriptableUrl } from "../shared/browser";
import { TimeoutError, withCancellationTimeout } from "../shared/cancellation";
import { getBrowserApi } from "../shared/browser-api";
import { PAGE_SCRIPT } from "../shared/page-scripts";
import { withLock } from "../shared/locks";
import { sessionRecord } from "../shared/session-record";
import { STORAGE_KEYS } from "../shared/storage-keys";
import { TOP_FRAME_ID } from "../shared/page-refs";
import type { PageAgentReply } from "../page";
import type { RunTab } from "./run-tab";

const INJECT_TIMEOUT_MS = 5_000;
const CALL_TIMEOUT_MS = 30_000;

export class PageError extends Error {}

const floorStore = sessionRecord<number>(STORAGE_KEYS.pageRefFloor, () => 0);
const REF_FLOOR_LOCK = "page-ref-floor";
const blockedTabs = new Set<number>();

async function raiseFloor(value: number | undefined) {
  if (!value) return;
  await floorStore
    .update((floor) => Math.max(Number(floor) || 0, value))
    .catch(() => undefined);
}

export type PageTab = { id: number; title: string; url: string };

export async function pageTab(
  runTab: RunTab,
  tabId: unknown,
): Promise<PageTab> {
  const tab = await runTab.target(tabId).catch((error: unknown) => {
    throw new PageError(errorMessage(error));
  });
  if (!isScriptableUrl(tab.url))
    throw new PageError(unreadable(tab.id, tab.url));
  return { id: tab.id, title: tab.title || "", url: tab.url || "" };
}

function unreadable(tabId: number, url?: string) {
  return `Tab ${tabId} shows ${url || "a browser page"}, which extensions cannot read. Navigate it to a web page, or open one with tabs.`;
}

function blockedMessage(tabId: number) {
  return `Tab ${tabId} is not responding: a JavaScript dialog (alert, confirm or prompt) is probably open, or the page is busy. Answer a dialog with act steps [{action:"dialog", value:"accept"}] or "dismiss", or ask the user to close it.`;
}

function pageErrorFrom(tabId: number, error: unknown) {
  const message = errorMessage(error);
  if (/error page/i.test(message))
    return new PageError(
      `Tab ${tabId} failed to load (the browser shows an error page). Reload it or open another URL.`,
    );
  if (/cannot access|cannot be scripted|permission/i.test(message))
    return new PageError(unreadable(tabId));
  if (/no tab with id/i.test(message))
    return new PageError(`Tab ${tabId} was closed.`);
  if (/no frame with id/i.test(message))
    return new PageError(
      `That frame of tab ${tabId} is gone: the page removed or reloaded it.`,
    );
  return new PageError(message);
}

async function bounded<T>(
  tabId: number,
  call: () => Promise<T>,
  ms: number,
  signal?: AbortSignal,
): Promise<T> {
  if (blockedTabs.has(tabId)) throw new PageError(blockedMessage(tabId));
  const pending = call();
  try {
    return await withCancellationTimeout(
      () => pending,
      ms,
      blockedMessage(tabId),
      signal,
    );
  } catch (error) {
    signal?.throwIfAborted();
    if (error instanceof TimeoutError) {
      blockedTabs.add(tabId);
      pending.then(
        () => blockedTabs.delete(tabId),
        () => blockedTabs.delete(tabId),
      );
      throw new PageError(error.message);
    }
    throw pageErrorFrom(tabId, error);
  }
}

function inTabOrder<T>(tabId: number, task: () => Promise<T>): Promise<T> {
  return withLock(`page-tab:${tabId}`, task);
}

export type PageTarget = number | { tabId: number; frameId: number };

export type FrameCall = {
  frameId: number;
  optional: boolean;
  args?: Record<string, unknown>;
};

export type FrameReply = {
  frameId: number;
  value: unknown;
  frameIndex: number;
  title: string;
  description: string;
  url: string;
};

const frameTarget = (target: PageTarget) =>
  typeof target === "number"
    ? { tabId: target, frameId: TOP_FRAME_ID }
    : target;

function injectAgent(tabId: number, frameId: number) {
  return () =>
    getBrowserApi().scripting.executeScript({
      target: { tabId, frameIds: [frameId] },
      files: [PAGE_SCRIPT.pageAgent],
    });
}

function invokeAgent(
  tabId: number,
  frameId: number,
  method: string,
  args: Record<string, unknown>,
) {
  return async () => {
    const [result] = await getBrowserApi().scripting.executeScript({
      target: { tabId, frameIds: [frameId] },
      func: (name: string, values: Record<string, unknown>) =>
        (
          globalThis as unknown as {
            __obaPageAgent: (
              name: string,
              values: Record<string, unknown>,
            ) => unknown;
          }
        ).__obaPageAgent(name, values),
      args: [method, { ...args, frameId }],
    });
    return result?.result as PageAgentReply | undefined;
  };
}

function inFrame<T>(
  tabId: number,
  frame: FrameCall,
  call: () => Promise<T>,
  ms: number,
  signal?: AbortSignal,
): Promise<T | undefined> {
  if (!frame.optional) return bounded(tabId, call, ms, signal);
  return withCancellationTimeout(call, ms, "frame timeout", signal).catch(
    () => {
      signal?.throwIfAborted();
      return undefined;
    },
  );
}

function replyValue(reply: PageAgentReply | undefined, frameId: number) {
  if (!reply)
    throw new PageError(
      "The page did not answer; it may still be loading. Try again.",
    );
  if (!reply.ok) throw new PageError(reply.error);
  return {
    frameId,
    value: reply.value,
    frameIndex: reply.frameIndex,
    title: reply.title,
    description: reply.description,
    url: reply.url,
  };
}

export function callFrames(
  tabId: number,
  frames: FrameCall[],
  method: string,
  args: Record<string, unknown> = {},
  signal?: AbortSignal,
): Promise<FrameReply[]> {
  return inTabOrder(tabId, async () => {
    signal?.throwIfAborted();
    const injected = await Promise.all(
      frames.map((frame) =>
        inFrame(
          tabId,
          frame,
          injectAgent(tabId, frame.frameId),
          INJECT_TIMEOUT_MS,
          signal,
        ),
      ),
    );
    const ready = frames.filter((_, index) => injected[index]);
    return withLock(REF_FLOOR_LOCK, async () => {
      const refFloor = Number(await floorStore.get()) || 0;
      const values = { ...args, refFloor };
      const replies = await Promise.all(
        ready.map((frame) =>
          inFrame(
            tabId,
            frame,
            invokeAgent(tabId, frame.frameId, method, {
              ...values,
              ...frame.args,
            }),
            CALL_TIMEOUT_MS,
            signal,
          ),
        ),
      );
      await raiseFloor(
        Math.max(0, ...replies.map((reply) => reply?.refCounter || 0)),
      );
      return ready.flatMap((frame, index) => {
        const reply = replies[index];
        if (frame.optional && !reply?.ok) return [];
        return [replyValue(reply, frame.frameId)];
      });
    });
  });
}

export async function callPage<T = unknown>(
  target: PageTarget,
  method: string,
  args: Record<string, unknown> = {},
  signal?: AbortSignal,
): Promise<{ value: T; title: string; description: string; url: string }> {
  const { tabId, frameId } = frameTarget(target);
  const [reply] = await callFrames(
    tabId,
    [{ frameId, optional: false }],
    method,
    args,
    signal,
  );
  return {
    value: reply.value as T,
    title: reply.title,
    description: reply.description,
    url: reply.url,
  };
}

export function callMainWorld<A extends unknown[], R>(
  tabId: number,
  func: (...args: A) => R,
  args: A,
  signal?: AbortSignal,
): Promise<R[]> {
  return inTabOrder(tabId, async () => {
    signal?.throwIfAborted();
    const results = await bounded(
      tabId,
      () =>
        getBrowserApi().scripting.executeScript({
          target: { tabId, allFrames: true },
          world: "MAIN",
          func,
          args,
        }),
      INJECT_TIMEOUT_MS,
      signal,
    );
    return results.map((result) => result.result as R);
  });
}

export async function tabCharacterSet(
  tabId: number,
  signal?: AbortSignal,
): Promise<string | undefined> {
  const [result] = await bounded(
    tabId,
    () =>
      getBrowserApi().scripting.executeScript({
        target: { tabId },
        func: () => document.characterSet,
      }),
    INJECT_TIMEOUT_MS,
    signal,
  );
  return typeof result?.result === "string" ? result.result : undefined;
}
