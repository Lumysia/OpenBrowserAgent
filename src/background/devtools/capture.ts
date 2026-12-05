import { base64ToBytes } from "../../shared/binary";
import { errorMessage } from "../../shared/error-message";
import { isTextType } from "../../shared/mime";
import { CHARSET_ORIGIN, decodeText } from "../../shared/text-decoding";
import { tabCharacterSet } from "../page-agent";
import { isCdpHeld, releaseCdp, withCdp, type CdpSend } from "../cdp";
import type { RunContext } from "../tools/types";
import {
  CAPTURE_LIMITS,
  clearRecording,
  newRecording,
  recordEvent,
  type CaptureKind,
  type HttpEntry,
  type Recording,
} from "./capture-store";
import {
  httpDetail,
  socketDetail,
  summaryText,
  type BodyText,
  type CaptureFilter,
} from "./capture-text";

type TabRecording = Recording & {
  active: boolean;
  stopReason?: string;
  runs: WeakSet<RunContext>;
  run: RunContext;
  opened: Set<number>;
};

const recordings = new Map<number, TabRecording>();

const DOMAINS: Record<CaptureKind, string[]> = {
  console: ["Runtime", "Log"],
  exceptions: ["Runtime"],
  http: ["Network"],
  websocket: ["Network"],
};
const ALWAYS_ENABLED = ["Page"];

const STOP_REASON = {
  stopped: "stopped on request",
  runEnded: "the reply that started it ended",
  canceled: "the user canceled debugging from the browser's bar",
  detached: "the debugger detached",
} as const;

function onEvent(
  source: chrome.debugger.Debuggee,
  method: string,
  params?: object,
) {
  const recording =
    source.tabId === undefined ? undefined : recordings.get(source.tabId);
  if (!recording?.active) return;
  const values = (params || {}) as Record<string, any>;
  recordEvent(recording, method, values);
  if (method !== "Network.loadingFinished") return;
  const entry = recording.byRequest.get(values.requestId);
  if (entry?.kind === "http" && (entry.status ?? 0) >= 400)
    void keepErrorBody(source, entry);
}

async function keepErrorBody(
  source: chrome.debugger.Debuggee,
  entry: HttpEntry,
) {
  try {
    const result = (await chrome.debugger.sendCommand(
      source,
      "Network.getResponseBody",
      { requestId: entry.requestId },
    )) as Record<string, any>;
    if (source.tabId === undefined) return;
    const body = await responseBody(source.tabId, entry, result);
    entry.errorBody =
      "text" in body
        ? { text: body.text.slice(0, CAPTURE_LIMITS.errorBodyChars) }
        : body;
  } catch {}
}

function onDetach(source: chrome.debugger.Debuggee, reason: string) {
  if (source.tabId === undefined) return;
  const recording = recordings.get(source.tabId);
  if (!recording?.active) return;
  if (reason === "target_closed") recordings.delete(source.tabId);
  else
    markStopped(
      recording,
      reason === "canceled_by_user"
        ? STOP_REASON.canceled
        : STOP_REASON.detached,
    );
  updateListeners();
}

function markStopped(recording: TabRecording, reason: string) {
  recording.active = false;
  recording.stopReason = reason;
}

function onTabCreated(tab: chrome.tabs.Tab) {
  const opener =
    tab.openerTabId === undefined ? undefined : current(tab.openerTabId);
  if (!opener?.active || tab.id === undefined) return;
  opener.opened.add(tab.id);
  void startCapture(tab.id, [...opener.include], opener.run).catch(() => {
    opener.opened.delete(tab.id!);
  });
}

function updateListeners() {
  const recording = [...recordings.values()].some((item) => item.active);
  for (const [event, listener] of [
    [chrome.debugger.onEvent, onEvent],
    [chrome.debugger.onDetach, onDetach],
    [chrome.tabs.onCreated, onTabCreated],
  ] as const) {
    const has = event.hasListener(listener as never);
    if (recording && !has) event.addListener(listener as never);
    if (!recording && has) event.removeListener(listener as never);
  }
}

function current(tabId: number) {
  const recording = recordings.get(tabId);
  if (recording?.active && !isCdpHeld(tabId, "capture")) {
    markStopped(recording, STOP_REASON.detached);
    updateListeners();
  }
  return recording;
}

export async function startCapture(
  tabId: number,
  include: CaptureKind[],
  run: RunContext,
  signal?: AbortSignal,
) {
  const existing = current(tabId);
  const recording: TabRecording = existing?.active
    ? Object.assign(existing, { include: new Set(include), run })
    : {
        ...newRecording(include),
        active: true,
        runs: new WeakSet(),
        run,
        opened: new Set(),
      };
  recordings.set(tabId, recording);
  updateListeners();
  const domains = new Set([
    ...ALWAYS_ENABLED,
    ...include.flatMap((kind) => DOMAINS[kind]),
  ]);
  try {
    await withCdp(
      { tabId },
      async (send) => {
        for (const domain of domains) await send(`${domain}.enable`);
      },
      signal,
      "capture",
    );
  } catch (error) {
    if (!existing?.active) recordings.delete(tabId);
    updateListeners();
    throw error;
  }
  if (!recording.runs.has(run)) {
    recording.runs.add(run);
    run.onEnd(() => stopCapture(tabId, STOP_REASON.runEnded));
  }
  return { continued: !!existing?.active };
}

async function disableDomains(send: CdpSend) {
  for (const domain of ["Runtime", "Log", ...ALWAYS_ENABLED, "Network"])
    await send(`${domain}.disable`).catch(() => {});
}

export async function stopCapture(
  tabId: number,
  reason: string = STOP_REASON.stopped,
) {
  const recording = current(tabId);
  if (!recording?.active) return false;
  markStopped(recording, reason);
  updateListeners();
  await releaseCdp({ tabId }, "capture", disableDomains);
  return true;
}

export function captureNotFound(tabId: number) {
  return `Nothing was recorded on tab ${tabId}. Start with {"action":"capture"}, then reproduce the problem.`;
}

export async function capturedSummary(
  tabId: number,
  options: CaptureFilter & { clear: boolean; stop: boolean },
) {
  const recording = current(tabId);
  if (!recording) return undefined;
  if (options.stop) await stopCapture(tabId);
  const kinds = [...recording.include].join(", ");
  const header = recording.active
    ? `[Recording ${kinds} on tab ${tabId}; still recording.]`
    : `[Recorded ${kinds} on tab ${tabId}; stopped: ${recording.stopReason}.]`;
  const text = recording.entries.length
    ? summaryText(header, recording, options)
    : `${header}\nNothing recorded yet.`;
  const opened = [...recording.opened].filter((id) => recordings.has(id));
  const notes = [
    ...(opened.length
      ? [
          `[Tabs this page opened are recorded too: ${opened.map((id) => `tab ${id}`).join(", ")}; read them with their tabId.]`,
        ]
      : []),
    ...(options.clear
      ? [`[Cleared${recording.active ? "; still recording" : ""}.]`]
      : []),
  ];
  if (options.clear) clearRecording(recording);
  return {
    text: [text, ...notes].join("\n"),
    active: recording.active,
    entries: recording.entries.length,
  };
}

export async function captureEntryDetail(
  tabId: number,
  id: string,
  signal?: AbortSignal,
): Promise<{ text: string } | { error: string }> {
  const recording = current(tabId);
  if (!recording) return { error: captureNotFound(tabId) };
  const entry = recording.entries.find((item) => item.id === id);
  if (!entry)
    return {
      error: `No entry "${id}" in the recording of tab ${tabId}; ids come from {"action":"captured"}.`,
    };
  if (entry.kind === "websocket") return { text: socketDetail(entry) };
  if (entry.kind !== "http")
    return {
      error: `${id} is not a request; request takes the id of a request (r…) or WebSocket (w…).`,
    };
  return {
    text: httpDetail(entry, await bodies(tabId, recording, entry, signal)),
  };
}

const NOT_RECORDING = "not available: recording has stopped";

function unavailable(error: unknown) {
  const text = errorMessage(error);
  const message = /"message":"([^"]*)"/.exec(text)?.[1] || text;
  return `not available (${message}; Chrome drops bodies when the page navigates or reloads)`;
}

async function bodies(
  tabId: number,
  recording: TabRecording,
  entry: HttpEntry,
  signal?: AbortSignal,
): Promise<{ request?: BodyText; response?: BodyText }> {
  const sent = entry.postData ?? undefined;
  const needsRequest = sent === undefined && entry.hasPostData;
  const needsResponse =
    entry.status !== undefined && !entry.failure && !entry.errorBody;
  const request: BodyText | undefined =
    sent !== undefined ? { text: sent } : undefined;
  if (!recording.active)
    return {
      request: needsRequest ? { note: NOT_RECORDING } : request,
      response: needsResponse ? { note: NOT_RECORDING } : entry.errorBody,
    };
  return withCdp(
    { tabId },
    async (send) => ({
      request: needsRequest
        ? await send("Network.getRequestPostData", {
            requestId: entry.requestId,
          }).then(
            (result) => ({ text: String(result.postData ?? "") }),
            (error) => ({ note: unavailable(error) }),
          )
        : request,
      response: needsResponse
        ? await send("Network.getResponseBody", {
            requestId: entry.requestId,
          }).then(
            (result) => responseBody(tabId, entry, result, signal),
            (error) => ({ note: unavailable(error) }),
          )
        : entry.errorBody,
    }),
    signal,
  );
}

async function responseBody(
  tabId: number,
  entry: HttpEntry,
  result: Record<string, any>,
  signal?: AbortSignal,
): Promise<BodyText> {
  const body = String(result.body ?? "");
  if (!result.base64Encoded) return { text: body };
  const bytes = base64ToBytes(body);
  if (!isTextType(entry.mimeType || ""))
    return {
      note: `${bytes.length} bytes of ${entry.mimeType || "binary data"}, not shown`,
    };
  const contentType = responseContentType(entry) || entry.mimeType || "";
  const decoded = decodeText(bytes, { contentType });
  if (decoded.origin !== CHARSET_ORIGIN.invalid) return { text: decoded.text };
  const fallback = await tabCharacterSet(tabId, signal).catch(() => undefined);
  return { text: decodeText(bytes, { contentType, fallback }).text };
}

function responseContentType(entry: HttpEntry) {
  const header = Object.entries(entry.responseHeaders || {}).find(
    ([name]) => name.toLowerCase() === "content-type",
  );
  return header ? String(header[1]) : undefined;
}
