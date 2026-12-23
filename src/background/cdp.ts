import { abortable } from "../shared/cancellation";

export type CdpSend = (
  command: string,
  params?: Record<string, unknown>,
) => Promise<Record<string, any>>;

type Debuggee = chrome.debugger.Debuggee;
export type CdpHold = "emulation" | "capture" | "picker";
type Session = {
  target: Debuggee;
  attached: Promise<void>;
  holds: Set<CdpHold>;
  users: number;
  onDetach: (source: Debuggee) => void;
};

const sessions = new Map<string, Session>();
const closing = new Map<string, Promise<void>>();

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

function forget(key: string, session: Session) {
  if (sessions.get(key) === session) sessions.delete(key);
  chrome.debugger.onDetach.removeListener(session.onDetach);
}

function close(key: string, session: Session) {
  if (sessions.get(key) !== session) return;
  forget(key, session);
  const detached = chrome.debugger
    .detach(session.target)
    .catch(() => undefined)
    .finally(() => {
      if (closing.get(key) === detached) closing.delete(key);
    });
  closing.set(key, detached);
  return detached;
}

async function join(key: string, selected: Debuggee): Promise<Session> {
  await closing.get(key);
  const existing = sessions.get(key);
  if (existing) {
    existing.users++;
    try {
      await existing.attached;
    } catch (error) {
      existing.users--;
      throw error;
    }
    return existing;
  }
  const session: Session = {
    target: selected,
    attached: Promise.resolve(),
    holds: new Set(),
    users: 1,
    onDetach: (source) => {
      if (sameTarget(session.target, source)) forget(key, session);
    },
  };
  chrome.debugger.onDetach.addListener(session.onDetach);
  sessions.set(key, session);
  session.attached = chrome.debugger.attach(selected, "1.3");
  try {
    await session.attached;
  } catch (error) {
    session.users--;
    forget(key, session);
    throw error;
  }
  return session;
}

export async function withCdp<T>(
  args: Record<string, unknown>,
  run: (send: CdpSend) => Promise<T>,
  signal?: AbortSignal,
  hold?: CdpHold,
): Promise<T> {
  const { target: selected, key } = await resolveTarget(args);
  signal?.throwIfAborted();
  const session = await join(key, selected);
  const send: CdpSend = async (command, params) => {
    signal?.throwIfAborted();
    const result = await abortable(
      chrome.debugger.sendCommand(session.target, command, params),
      signal,
    );
    return (result || {}) as Record<string, any>;
  };
  let succeeded = false;
  try {
    signal?.throwIfAborted();
    const result = await run(send);
    succeeded = true;
    return result;
  } finally {
    session.users--;
    if (succeeded && hold) session.holds.add(hold);
    const idle = !session.users;
    if (idle && (signal?.aborted || !session.holds.size))
      await close(key, session);
  }
}

export async function releaseCdp(
  args: Record<string, unknown>,
  hold: CdpHold,
  undo?: (send: CdpSend) => Promise<unknown>,
) {
  const { key } = await resolveTarget(args);
  const session = sessions.get(key);
  if (!session?.holds.has(hold)) return false;
  if (undo)
    await undo(
      async (command, params) =>
        ((await chrome.debugger.sendCommand(session.target, command, params)) ||
          {}) as Record<string, any>,
    ).catch(() => {});
  session.holds.delete(hold);
  if (!session.holds.size && !session.users) await close(key, session);
  return true;
}

export const isCdpHeld = (tabId: number, hold: CdpHold) =>
  !!sessions.get(tabKey(tabId))?.holds.has(hold);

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
