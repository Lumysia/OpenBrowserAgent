import { releaseCdp, withCdp, type CdpSend } from "./cdp";

const USER_ACTIVATION_MS = 5_000;
const AUTO_ATTACH = {
  autoAttach: true,
  waitForDebuggerOnStart: false,
  flatten: true,
};

const guardedTabs = new Set<number>();
const blockedTabs = new Set<number>();
const releaseTimers = new Map<number, ReturnType<typeof setTimeout>>();
let listening = false;

type Session = { tabId: number; sessionId: string };

async function interceptSession(target: Session) {
  const send = (command: string, params?: Record<string, unknown>) =>
    chrome.debugger.sendCommand(
      target as chrome.debugger.Debuggee,
      command,
      params,
    );
  await send("Page.enable");
  await send("Page.setInterceptFileChooserDialog", { enabled: true });
  await send("Target.setAutoAttach", AUTO_ATTACH);
}

function listen() {
  if (listening) return;
  listening = true;
  chrome.debugger.onEvent.addListener((source, method, params) => {
    const tabId = source.tabId;
    if (tabId === undefined || !guardedTabs.has(tabId)) return;
    if (method === "Page.fileChooserOpened") blockedTabs.add(tabId);
    const sessionId = (params as { sessionId?: string } | undefined)?.sessionId;
    if (method === "Target.attachedToTarget" && sessionId)
      interceptSession({ tabId, sessionId }).catch(() => undefined);
  });
}

async function intercept(send: CdpSend) {
  await send("Page.enable");
  await send("Page.setInterceptFileChooserDialog", { enabled: true });
  await send("Target.setAutoAttach", AUTO_ATTACH);
}

function releaseLater(tabId: number) {
  clearTimeout(releaseTimers.get(tabId));
  releaseTimers.set(
    tabId,
    setTimeout(() => {
      releaseTimers.delete(tabId);
      guardedTabs.delete(tabId);
      releaseCdp({ tabId }, "picker", async (send) => {
        await send("Page.setInterceptFileChooserDialog", { enabled: false });
        await send("Target.setAutoAttach", {
          ...AUTO_ATTACH,
          autoAttach: false,
        });
      }).catch(() => undefined);
    }, USER_ACTIVATION_MS),
  );
}

export async function withoutFilePicker<T>(
  tabId: number,
  input: (send: CdpSend) => Promise<T>,
  signal?: AbortSignal,
): Promise<T> {
  listen();
  guardedTabs.add(tabId);
  try {
    return await withCdp(
      { tabId },
      async (send) => {
        await intercept(send);
        return input(send);
      },
      signal,
      "picker",
    );
  } finally {
    releaseLater(tabId);
  }
}

export function takeBlockedPicker(tabId: number) {
  return blockedTabs.delete(tabId);
}
