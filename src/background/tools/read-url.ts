import { isHtmlType, isTextType, typeForName } from "../../shared/mime";
import { errorMessage } from "../../shared/error-message";
import { isVisionImageMimeType } from "../../shared/attachments";
import { bytesToBase64 } from "../../shared/binary";
import { hasToolGroup } from "../../shared/agents";
import { trimmedString } from "../../shared/values";
import { CharsetError, decodeFetched } from "../fetched-text";
import { fetchedHtmlMarkdown } from "../html-markdown";
import { binaryText, type Loaded } from "./read-text";
import { fail, type RunContext } from "./types";

const THIN_PAGE_CHARS = 200;

export async function loadUrl(
  url: string,
  input: Record<string, unknown>,
  run: RunContext,
  signal?: AbortSignal,
): Promise<Loaded> {
  let response: Response;
  try {
    response = await fetch(url, { credentials: "include", signal });
  } catch (error) {
    signal?.throwIfAborted();
    return { result: fail(`Could not fetch ${url}: ${errorMessage(error)}`) };
  }
  if (!response.ok)
    return {
      result: fail(`Fetching ${url} failed with HTTP ${response.status}.`),
    };
  const blob = await response.blob();
  const type = blob.type || "application/octet-stream";
  const details: Record<string, unknown> = {
    source: url,
    type,
    size: blob.size,
  };
  const html = isHtmlType(type);
  if (input.encoding === "base64")
    return binaryText(
      url,
      new Uint8Array(await blob.arrayBuffer()),
      input,
      details,
      [],
    );
  if (
    html ||
    isTextType(type) ||
    (type === "application/octet-stream" &&
      isTextType(typeForName(new URL(url).pathname)))
  ) {
    let decoded: Awaited<ReturnType<typeof decodeFetched>>;
    try {
      decoded = await decodeFetched(new Uint8Array(await blob.arrayBuffer()), {
        contentType: response.headers.get("content-type") || type,
        url: response.url || url,
        override: trimmedString(input.charset),
        preferTabId: run.tab.id,
        signal,
      });
    } catch (error) {
      if (error instanceof CharsetError) return { result: fail(error.message) };
      throw error;
    }
    const charsetDetails = { ...details, charset: decoded.charset };
    if (html)
      return htmlText(
        response.url || url,
        url,
        decoded.text,
        charsetDetails,
        decoded.note,
        hasToolGroup(run.agent, "browser"),
      );
    return {
      text: {
        label: url,
        text: decoded.text,
        details: charsetDetails,
        sources: [{ kind: "file", title: url, url }],
        note: decoded.note,
      },
    };
  }
  if (isVisionImageMimeType(type)) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    return {
      result: {
        text: `Image ${url} attached.`,
        details,
        image: {
          dataUrl: `data:${type};base64,${bytesToBase64(bytes)}`,
          type,
        },
      },
    };
  }
  return binaryText(
    url,
    new Uint8Array(await blob.arrayBuffer()),
    input,
    details,
    [{ kind: "file", title: url, url }],
  );
}

async function htmlText(
  url: string,
  requested: string,
  html: string,
  details: Record<string, unknown>,
  charsetNote: string,
  canOpenTabs: boolean,
): Promise<Loaded> {
  const page = await fetchedHtmlMarkdown(html, url);
  const title = page.title || url;
  const visible = page.text.replace(/\]\([^)]*\)/g, "]").replace(/\s+/g, "");
  const thin =
    visible.length < THIN_PAGE_CHARS
      ? `[Only ${visible.length} characters of text in the fetched HTML: the page may need JavaScript, a login or a bot check.${canOpenTabs ? " Open it with tabs (action open) to read it as the browser shows it." : ""}]`
      : "";
  return {
    text: {
      label: `${title} | ${url}`,
      text: page.text,
      details: { ...details, title, chars: page.text.length },
      sources: [
        {
          kind: "page",
          title,
          url,
          ...(requested !== url ? { aliases: [requested] } : {}),
          snippet: page.description || undefined,
        },
      ],
      note: [charsetNote, thin].filter(Boolean).join("\n"),
    },
  };
}
