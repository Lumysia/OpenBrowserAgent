import { delay } from "../../shared/cancellation";
import {
  isFinishedDownload,
  needsUserForDownload,
  type DownloadRecord,
} from "../../shared/downloads";
import { getBrowserApi } from "../../shared/browser-api";
import { sessionRecord } from "../../shared/session-record";
import { STORAGE_KEYS } from "../../shared/storage-keys";
import { ownerChat, type RunContext } from "../tools/types";
import { downloadRecord } from "./records";

const ENTRY_MAX_AGE_MS = 24 * 60 * 60 * 1000;
const POLL_MS = 1000;
const RECENT_DOWNLOAD_MS = 2 * 60 * 1000;

const DOWNLOADS_UNAVAILABLE =
  "This browser does not let extensions download files or see downloads (Safari has no downloads API). To get a file, open its URL in a tab with tabs so the browser downloads or shows it, or give the user the link.";

type Entry = {
  chat?: string;
  fromTask?: true;
  seen?: string[];
  url?: string;
  filename?: string;
  at: number;
};

type Run = Pick<RunContext, "chatId" | "parentChatId">;

const agentDownloads = sessionRecord<Record<string, Entry>>(
  STORAGE_KEYS.agentDownloads,
  () => ({}),
);

export class DownloadsUnavailableError extends Error {
  constructor() {
    super(DOWNLOADS_UNAVAILABLE);
  }
}

export function downloadsApi() {
  const downloads = getBrowserApi().downloads;
  if (!downloads?.download || !downloads.search)
    throw new DownloadsUnavailableError();
  return downloads;
}

const load = () => agentDownloads.get();

async function update(change: (entries: Record<string, Entry>) => void) {
  await agentDownloads.update((entries) => {
    const now = Date.now();
    for (const [id, entry] of Object.entries(entries))
      if (now - entry.at > ENTRY_MAX_AGE_MS) delete entries[id];
    change(entries);
    return entries;
  });
}

export function claimDownload(
  run: Run & Pick<RunContext, "unattended">,
  id: number,
  request: { url?: string; filename?: string } = {},
) {
  return update((entries) => {
    const entry = entries[id];
    entries[id] = {
      ...entry,
      ...request,
      chat: ownerChat(run),
      ...(run.unattended ? { fromTask: true as const } : {}),
      at: Date.now(),
    };
  });
}

export async function downloadOwner(id: number) {
  return (await load())[id];
}

export function markSeen(run: Run, records: DownloadRecord[]) {
  const finished = records.filter((record) =>
    isFinishedDownload(record.status),
  );
  if (!finished.length) return Promise.resolve();
  const chat = ownerChat(run);
  return update((entries) => {
    for (const record of finished) {
      const entry = (entries[record.id] ||= { at: Date.now() });
      entry.seen = [...new Set([...(entry.seen || []), chat])];
    }
  });
}

export async function findRecord(run: Run, id: number) {
  const [item] = await downloadsApi().search({ id });
  if (!item) return undefined;
  const entry = await downloadOwner(id);
  return downloadRecord(item, { mine: entry?.chat === ownerChat(run) });
}

export async function recordsFor(
  run: Run,
  items: chrome.downloads.DownloadItem[],
) {
  const entries = await load();
  const chat = ownerChat(run);
  return items.map((item) =>
    downloadRecord(item, { mine: entries[item.id]?.chat === chat }),
  );
}

export async function chatRecords(
  run: Run,
  options: { query: string; limit: number },
) {
  const chat = ownerChat(run);
  const ids = Object.entries(await load())
    .filter(([, entry]) => entry.chat === chat)
    .map(([id]) => Number(id));
  const api = downloadsApi();
  const items = (
    await Promise.all(
      ids.map((id) =>
        api.search({
          id,
          ...(options.query ? { query: [options.query] } : {}),
        }),
      ),
    )
  ).flat();
  items.sort((a, b) => Date.parse(b.startTime) - Date.parse(a.startTime));
  return items
    .slice(0, options.limit)
    .map((item) => downloadRecord(item, { mine: true }));
}

function nextChange(ms: number, signal?: AbortSignal) {
  const api = downloadsApi();
  return new Promise<void>((resolve, reject) => {
    const done = () => {
      api.onChanged?.removeListener(done);
      api.onCreated?.removeListener(done);
      signal?.removeEventListener("abort", aborted);
      resolve();
    };
    const aborted = () => {
      done();
      reject(signal?.reason);
    };
    api.onChanged?.addListener(done);
    api.onCreated?.addListener(done);
    signal?.addEventListener("abort", aborted, { once: true });
    delay(Math.max(0, Math.min(POLL_MS, ms)), signal).then(
      done,
      () => undefined,
    );
  });
}

export async function settleDownload(
  run: Run,
  id: number,
  timeoutMs: number,
  signal?: AbortSignal,
) {
  const end = Date.now() + timeoutMs;
  let record = await findRecord(run, id);
  let waitingForUser = !!record && needsUserForDownload(record.status);
  while (record && Date.now() < end) {
    if (isFinishedDownload(record.status)) break;
    const needsUser = needsUserForDownload(record.status);
    if (needsUser && !waitingForUser) break;
    if (!needsUser) waitingForUser = false;
    await nextChange(end - Date.now(), signal);
    record = await findRecord(run, id);
  }
  return record;
}

export async function pageDownloadsSince(run: Run, since: number) {
  const items = await downloadsApi().search({
    startedAfter: new Date(since).toISOString(),
    orderBy: ["startTime"],
  });
  const entries = await load();
  const chat = ownerChat(run);
  const runtimeId = getBrowserApi().runtime?.id;
  return items.filter(
    (item) =>
      !fromExtension(item, runtimeId) &&
      (!entries[item.id]?.chat || entries[item.id].chat === chat),
  );
}

function fromExtension(
  item: chrome.downloads.DownloadItem,
  runtimeId: string | undefined,
) {
  return !!item.byExtensionId && item.byExtensionId === runtimeId;
}

export async function unseenDownload(
  run: Run,
  timeoutMs: number,
  signal?: AbortSignal,
) {
  const chat = ownerChat(run);
  const end = Date.now() + timeoutMs;
  const since = Date.now() - RECENT_DOWNLOAD_MS;
  const runtimeId = getBrowserApi().runtime?.id;
  while (true) {
    const [items, entries] = await Promise.all([
      downloadsApi().search({
        startedAfter: new Date(since).toISOString(),
        orderBy: ["-startTime"],
      }),
      load(),
    ]);
    const item = items.find((candidate) => {
      const entry = entries[candidate.id];
      if (entry?.chat && entry.chat !== chat) return false;
      if (entry?.seen?.includes(chat)) return false;
      return entry?.chat === chat || !fromExtension(candidate, runtimeId);
    });
    if (item || Date.now() >= end) return item;
    await nextChange(end - Date.now(), signal);
  }
}
