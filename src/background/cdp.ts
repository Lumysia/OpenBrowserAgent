import { abortable } from "../shared/cancellation";

export type CdpSend = (
  command: string,
  params?: Record<string, unknown>,
) => Promise<Record<string, any>>;

type Debuggee = chrome.debugger.Debuggee;
export type CdpHold = "emulation" | "capture" | "picker";
type Retained = {
  target: Debuggee;
  onDetach: (source: Debuggee) => void;
  holds: Set<CdpHold>;
};

const retained = new Map<string, Retained>();

const tabKey = (tabId: number) => `tab:${tabId}`;

async function resolveTarget(args: Record<string, unknown>) {
  const targetId =
    typeof args.targetId === "string" ? args.targetId.trim() : "";
  const tabId = Number(args.tabId);
  const hasTab = Number.isInteger(tabId) && tabId > 0;
  if (targetId) {
    const targets = await chrome.debugger.getTargets().catch(() => []);
    const match = targets.find((target) => target.id === targetId);
    if (hasTab && match?.tabId !== undefined && match.tabId !== tabId)
      throw new Error("CDP targetId and tabId identify different pages.");
    return {
      target: { targetId },
      key:
        match?.tabId !== undefined ? tabKey(match.tabId) : `target:${targetId}`,
    };
  }
  if (!hasTab) throw new Error("A tabId or targetId is required.");
  return { target: { tabId }, key: tabKey(tabId) };
}

function sameTarget(a: Debuggee, b: Debuggee) {
  return a.targetId ? a.targetId === b.targetId : a.tabId === b.tabId;
}

async function detach(target: Debuggee) {
  await chrome.debugger.detach(target).catch(() => {});
}

function release(key: string) {
  const session = retained.get(key);
  if (!session) return;
  retained.delete(key);
  chrome.debugger.onDetach.removeListener(session.onDetach);
  return detach(session.target);
}

function retain(key: string, target: Debuggee, hold: CdpHold) {
  const onDetach = (source: Debuggee) => {
    if (!sameTarget(target, source)) return;
    retained.delete(key);
    chrome.debugger.onDetach.removeListener(onDetach);
  };
  chrome.debugger.onDetach.addListener(onDetach);
  retained.set(key, { target, onDetach, holds: new Set([hold]) });
}

export async function withCdp<T>(
  args: Record<string, unknown>,
  run: (send: CdpSend) => Promise<T>,
  signal?: AbortSignal,
  hold?: CdpHold,
): Promise<T> {
  const { target: selected, key } = await resolveTarget(args);
  signal?.throwIfAborted();
  const target = retained.get(key)?.target ?? selected;
  if (!retained.has(key)) {
    await chrome.debugger.attach(target, "1.3");
    if (signal?.aborted) {
      await detach(target);
      signal.throwIfAborted();
    }
  }
  const send: CdpSend = async (command, params) => {
    signal?.throwIfAborted();
    const result = await abortable(
      chrome.debugger.sendCommand(target, command, params),
      signal,
    );
    return (result || {}) as Record<string, any>;
  };
  let succeeded = false;
  try {
    const result = await run(send);
    succeeded = true;
    return result;
  } finally {
    const session = retained.get(key);
    if (signal?.aborted) {
      if (session) await release(key);
      else await detach(target);
    } else if (session) {
      if (succeeded && hold) session.holds.add(hold);
    } else if (succeeded && hold) retain(key, target, hold);
    else await detach(target);
  }
}

export async function releaseCdp(
  args: Record<string, unknown>,
  hold: CdpHold,
  undo?: (send: CdpSend) => Promise<unknown>,
) {
  const { key } = await resolveTarget(args);
  const session = retained.get(key);
  if (!session?.holds.has(hold)) return false;
  if (undo)
    await undo(
      async (command, params) =>
        ((await chrome.debugger.sendCommand(session.target, command, params)) ||
          {}) as Record<string, any>,
    ).catch(() => {});
  session.holds.delete(hold);
  if (!session.holds.size) await release(key);
  return true;
}

export const isCdpHeld = (tabId: number, hold: CdpHold) =>
  !!retained.get(tabKey(tabId))?.holds.has(hold);

export async function cdpEvaluate(send: CdpSend, expression: string) {
  const result = await send("Runtime.evaluate", {
    expression,
    awaitPromise: true,
    returnByValue: true,
  });
  return {
    value: result.result?.value,
    exception: result.exceptionDetails?.text as string | undefined,
  };
}
