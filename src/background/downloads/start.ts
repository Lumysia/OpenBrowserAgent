import { bytesToBase64 } from "../../shared/binary";
import { OFFSCREEN_MESSAGE } from "../../shared/offscreen";
import { getBrowserApi } from "../../shared/browser-api";
import { offscreenRequest } from "../offscreen";
import type { RunContext } from "../tools/types";
import { nameFromUrl, safeDownloadPath } from "./filenames";
import { claimDownload, downloadsApi } from "./tracker";

type Run = Pick<RunContext, "chatId" | "parentChatId" | "unattended">;

const NAME_SUGGESTION_MS = 30_000;
const BLOB_URL_MAX_MS = 30 * 60 * 1000;

export async function startDownload(
  run: Run,
  request: { url: string; filename?: string; folder?: string },
  signal?: AbortSignal,
) {
  const api = downloadsApi();
  const { url, folder = "" } = request;
  const filename = request.filename?.trim();
  signal?.throwIfAborted();
  let id: number;
  if (filename) {
    id = await api.download({
      url,
      filename: safeDownloadPath(filename, folder),
      conflictAction: "uniquify",
    });
  } else if (folder.trim() && api.onDeterminingFilename) {
    id = await withFolderSuggestion(url, folder, () =>
      api.download({ url, conflictAction: "uniquify" }),
    );
  } else if (folder.trim()) {
    id = await api.download({
      url,
      filename: safeDownloadPath(nameFromUrl(url), folder),
      conflictAction: "uniquify",
    });
  } else {
    id = await api.download({ url, conflictAction: "uniquify" });
  }
  await claimDownload(run, id, { url, filename: request.filename });
  return id;
}

async function withFolderSuggestion(
  url: string,
  folder: string,
  start: () => Promise<number>,
) {
  const api = getBrowserApi().downloads;
  const runtimeId = getBrowserApi().runtime.id;
  let matched = false;
  const listener = (
    item: chrome.downloads.DownloadItem,
    suggest: (suggestion?: chrome.downloads.FilenameSuggestion) => void,
  ) => {
    if (matched || item.byExtensionId !== runtimeId || item.url !== url) {
      suggest();
      return;
    }
    matched = true;
    suggest({
      filename: safeDownloadPath(item.filename, folder),
      conflictAction: "uniquify",
    });
    stop();
  };
  const stop = () => {
    clearTimeout(timer);
    api.onDeterminingFilename.removeListener(listener);
  };
  const timer = setTimeout(stop, NAME_SUGGESTION_MS);
  api.onDeterminingFilename.addListener(listener);
  try {
    return await start();
  } catch (error) {
    stop();
    throw error;
  }
}

async function blobUrl(blob: Blob) {
  if (typeof URL.createObjectURL === "function") {
    const url = URL.createObjectURL(blob);
    return { url, release: () => URL.revokeObjectURL(url) };
  }
  const url = await offscreenRequest<string>(
    {
      type: OFFSCREEN_MESSAGE.createBlobUrl,
      base64: bytesToBase64(new Uint8Array(await blob.arrayBuffer())),
      mimeType: blob.type,
    },
    "The file could not be prepared for download.",
  );
  return {
    url,
    release: () =>
      offscreenRequest(
        { type: OFFSCREEN_MESSAGE.revokeBlobUrl, url },
        "",
      ).catch(() => undefined),
  };
}

export async function saveFile(
  run: Run,
  file: { blob: Blob; path: string },
  signal?: AbortSignal,
) {
  const api = downloadsApi();
  signal?.throwIfAborted();
  const { url, release } = await blobUrl(file.blob);
  let id: number;
  try {
    signal?.throwIfAborted();
    id = await api.download({
      url,
      filename: file.path,
      conflictAction: "uniquify",
    });
  } catch (error) {
    release();
    throw error;
  }
  releaseWhenDone(id, release);
  await claimDownload(run, id, { filename: file.path });
  return id;
}

function releaseWhenDone(id: number, release: () => void) {
  const api = getBrowserApi().downloads;
  let released = false;
  const finish = () => {
    if (released) return;
    released = true;
    clearTimeout(timer);
    api.onChanged?.removeListener(changed);
    api.onErased?.removeListener(erased);
    release();
  };
  const changed = (delta: chrome.downloads.DownloadDelta) => {
    if (delta.id !== id) return;
    const state = delta.state?.current;
    if (state === "complete" || state === "interrupted") finish();
  };
  const erased = (erasedId: number) => {
    if (erasedId === id) finish();
  };
  const timer = setTimeout(finish, BLOB_URL_MAX_MS);
  api.onChanged?.addListener(changed);
  api.onErased?.addListener(erased);
  api
    .search({ id })
    .then(([item]) => {
      if (!item || item.state !== "in_progress") finish();
    })
    .catch(() => undefined);
}
