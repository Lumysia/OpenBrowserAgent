import { AGENT_MESSAGE } from "../../../packages/local-execution-bridge/bin/runtime/agent-protocol.mjs";
import { getBrowserApi } from "../../shared/browser-api";
import { BRIDGE_MESSAGE } from "../../shared/local-execution-bridge-protocol";
import { LOCAL_EXECUTION_BRIDGE_DEFAULT_HOST_NAME } from "../../shared/local-execution-bridges";
import {
  OUTSIDE_RELAY_STATE,
  type OutsideRelayStatus,
} from "../../shared/outside-agents-runtime";
import type { OutsideAgent } from "../../shared/outside-agents";
import { storage } from "../../shared/storage";
import { recordOf, trimmedString } from "../../shared/values";
import {
  callSessionTool,
  cancelSessionCall,
  endAllSessions,
  endSession,
  openSession,
  refreshSessions,
} from "./sessions";

const RETRY_DELAYS_MS = [2_000, 10_000, 30_000, 60_000];

let port: chrome.runtime.Port | undefined;
let entries: OutsideAgent[] = [];
let retries = 0;
let retryTimer: ReturnType<typeof setTimeout> | undefined;
let status: OutsideRelayStatus = { state: OUTSIDE_RELAY_STATE.off };

export function outsideRelayStatus() {
  return status;
}

export function setupOutsideAgents() {
  storage.outsideAgents.watch(apply);
  storage.outsideAgents.get().then(apply).catch(console.warn);
}

function apply(next: OutsideAgent[]) {
  entries = next;
  if (entries.length) connect();
  else disconnect();
  refreshSessions(entries, send).catch(console.warn);
}

function send(message: Record<string, unknown>) {
  try {
    port?.postMessage(message);
  } catch (error) {
    console.warn("Failed to reach the local agent relay", error);
  }
}

function connect() {
  if (port || retryTimer || !getBrowserApi().runtime.connectNative) return;
  status = { state: OUTSIDE_RELAY_STATE.connecting };
  const opened = getBrowserApi().runtime.connectNative(
    LOCAL_EXECUTION_BRIDGE_DEFAULT_HOST_NAME,
  );
  port = opened;
  opened.onMessage.addListener((value) => receive(recordOf(value)));
  opened.onDisconnect.addListener(() => {
    const error = getBrowserApi().runtime.lastError?.message || "";
    if (port !== opened) return;
    port = undefined;
    status = { state: OUTSIDE_RELAY_STATE.unavailable, error };
    endAllSessions(send).catch(console.warn);
    if (!entries.length) return;
    const delay =
      RETRY_DELAYS_MS[Math.min(retries, RETRY_DELAYS_MS.length - 1)];
    retries++;
    retryTimer = setTimeout(() => {
      retryTimer = undefined;
      if (entries.length) connect();
    }, delay);
  });
  send({ type: AGENT_MESSAGE.listen });
}

function disconnect() {
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = undefined;
  retries = 0;
  status = { state: OUTSIDE_RELAY_STATE.off };
  const current = port;
  port = undefined;
  endAllSessions(send).catch(console.warn);
  current?.disconnect();
}

function receive(message: Record<string, unknown>) {
  if (message.type === AGENT_MESSAGE.listening) {
    status = message.error
      ? {
          state: OUTSIDE_RELAY_STATE.unavailable,
          error: trimmedString(message.error),
        }
      : { state: OUTSIDE_RELAY_STATE.listening };
    if (!message.error) retries = 0;
    return;
  }
  if (message.type === BRIDGE_MESSAGE.error) {
    status = {
      state: OUTSIDE_RELAY_STATE.outdated,
      error: trimmedString(message.error),
    };
    return;
  }
  if (message.type === AGENT_MESSAGE.open) {
    openSession(message, entries, send).catch(console.warn);
    return;
  }
  if (message.type === AGENT_MESSAGE.call) {
    callSessionTool(message, send).catch(console.warn);
    return;
  }
  if (message.type === AGENT_MESSAGE.cancel) {
    cancelSessionCall(message);
    return;
  }
  if (message.type === AGENT_MESSAGE.close)
    endSession(trimmedString(message.connection), send).catch(console.warn);
}
