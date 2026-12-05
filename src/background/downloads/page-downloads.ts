import type { RunContext } from "../tools/types";
import { downloadLine } from "./records";
import {
  claimDownload,
  DownloadsUnavailableError,
  markSeen,
  pageDownloadsSince,
  settleDownload,
} from "./tracker";

const CLICK_DOWNLOAD_WAIT_MS = 3000;

export async function downloadsStartedSince(
  run: Pick<RunContext, "chatId" | "parentChatId">,
  since: number,
  signal?: AbortSignal,
) {
  let items: chrome.downloads.DownloadItem[];
  try {
    items = await pageDownloadsSince(run, since);
  } catch (error) {
    if (error instanceof DownloadsUnavailableError) return [];
    throw error;
  }
  for (const item of items)
    await claimDownload(run, item.id, { url: item.url });
  const records = (
    await Promise.all(
      items.map((item) =>
        settleDownload(run, item.id, CLICK_DOWNLOAD_WAIT_MS, signal),
      ),
    )
  ).filter((record) => !!record);
  await markSeen(run, records);
  return records;
}

export function startedDownloadLines(
  records: Awaited<ReturnType<typeof downloadsStartedSince>>,
) {
  if (!records.length) return [];
  return [
    `Started ${records.length === 1 ? "a download" : `${records.length} downloads`}:`,
    ...records.map((record) => downloadLine(record)),
  ];
}
