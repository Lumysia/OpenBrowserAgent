import { getBrowserApi } from "../shared/browser-api";
import {
  CHARSET_ORIGIN,
  charsetEncoding,
  decodeText,
  type DecodedText,
} from "../shared/text-decoding";
import { tabCharacterSet } from "./page-agent";

export class CharsetError extends Error {}

export async function originCharacterSet(
  url: string,
  preferTabId?: number,
  signal?: AbortSignal,
) {
  let origin: string;
  try {
    origin = new URL(url).origin;
  } catch {
    return undefined;
  }
  const tabs = await getBrowserApi()
    .tabs.query({})
    .catch(() => [] as chrome.tabs.Tab[]);
  const sameOrigin = tabs
    .filter((tab) => {
      try {
        return tab.id !== undefined && new URL(tab.url || "").origin === origin;
      } catch {
        return false;
      }
    })
    .sort(
      (a, b) => Number(b.id === preferTabId) - Number(a.id === preferTabId),
    );
  for (const tab of sameOrigin) {
    const charset = await tabCharacterSet(tab.id!, signal).catch(() => {
      signal?.throwIfAborted();
      return undefined;
    });
    if (charset) return { charset, origin };
  }
  return undefined;
}

export async function decodeFetched(
  bytes: Uint8Array,
  options: {
    contentType: string;
    url: string;
    override?: string;
    preferTabId?: number;
    signal?: AbortSignal;
  },
): Promise<DecodedText & { note: string }> {
  if (options.override && !charsetEncoding(options.override))
    throw new CharsetError(
      `"${options.override}" is not a character set the browser knows. Use a label like utf-8, gbk, gb18030, big5, shift_jis, euc-kr or windows-1252.`,
    );
  const first = decodeText(bytes, {
    contentType: options.contentType,
    override: options.override,
  });
  if (first.origin !== CHARSET_ORIGIN.invalid) return { ...first, note: "" };
  const page = await originCharacterSet(
    options.url,
    options.preferTabId,
    options.signal,
  );
  const decoded = page
    ? decodeText(bytes, {
        contentType: options.contentType,
        fallback: page.charset,
      })
    : first;
  if (decoded.origin === CHARSET_ORIGIN.fallback)
    return {
      ...decoded,
      note: `[Decoded as ${decoded.charset}, the character set of the open ${page!.origin} page: the response declares none and is not valid UTF-8. Pass charset to decode it differently.]`,
    };
  return {
    ...decoded,
    note: `[The bytes are not valid UTF-8 and declare no character set, so some characters show as �. Read again with charset set to the real encoding.]`,
  };
}
