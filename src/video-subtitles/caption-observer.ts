import {
  CAPTION_PEEK_BYTES,
  CAPTION_READING,
  captionReading,
  isCaptionText,
  startsLikeCaptions,
  type CaptionReading,
} from "../shared/video-subtitles/caption-filter";
import {
  CAPTION_FILE_EVENT,
  CAPTION_RESPONSE_MAX_CHARS,
} from "../shared/video-subtitles/protocol";

const INSTALLED = Symbol.for("oba.captionObserver");

export type CaptionObserverScope = {
  fetch?: typeof fetch;
  XMLHttpRequest?: typeof XMLHttpRequest;
  document: Pick<Document, "dispatchEvent" | "getElementsByTagName">;
  CustomEvent: typeof CustomEvent;
};

export function installCaptionObserver(
  scope: CaptionObserverScope,
  maxChars = CAPTION_RESPONSE_MAX_CHARS,
) {
  const flags = scope as unknown as Record<symbol, boolean>;
  if (flags[INSTALLED]) return;
  flags[INSTALLED] = true;

  const { document } = scope;
  const videos = document.getElementsByTagName("video");
  const reading = (url: string, type: string | null, length: string | null) =>
    videos.length > 0
      ? captionReading({ url, type, length }, maxChars)
      : undefined;

  const report = (url: string, text: string) => {
    if (text.length > maxChars || !isCaptionText(text)) return;
    document.dispatchEvent(
      new scope.CustomEvent(CAPTION_FILE_EVENT, {
        detail: JSON.stringify({ url, text }),
      }),
    );
  };

  const readHead = async (
    body: ReadableStream<Uint8Array>,
    how: CaptionReading,
  ) => {
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let text = "";
    let checked = how !== CAPTION_READING.peek;
    try {
      while (text.length <= maxChars) {
        const { done, value } = await reader.read();
        if (done) return text + decoder.decode();
        text += decoder.decode(value, { stream: true });
        if (!checked && text.length >= CAPTION_PEEK_BYTES) {
          if (!startsLikeCaptions(text.slice(0, CAPTION_PEEK_BYTES)))
            return undefined;
          checked = true;
        }
      }
      return undefined;
    } finally {
      reader.cancel().catch(() => undefined);
    }
  };

  const textOf = (buffer: ArrayBuffer) => {
    if (buffer.byteLength > maxChars * 3) return undefined;
    const bytes = new Uint8Array(buffer);
    const decoder = new TextDecoder();
    if (
      !startsLikeCaptions(decoder.decode(bytes.subarray(0, CAPTION_PEEK_BYTES)))
    )
      return undefined;
    return decoder.decode(bytes);
  };

  const originalFetch = scope.fetch;
  if (originalFetch) {
    const observedFetch = function (
      this: unknown,
      ...args: Parameters<typeof fetch>
    ) {
      const response = originalFetch.apply(this, args);
      response
        .then((value) => {
          const { headers } = value;
          const how =
            value.ok &&
            reading(
              value.url,
              headers.get("content-type"),
              headers.get("content-length"),
            );
          if (!how) return;
          const body = value.clone().body;
          if (!body) return;
          return readHead(body, how).then(
            (text) => text !== undefined && report(value.url, text),
          );
        })
        .catch(() => undefined);
      return response;
    };
    try {
      scope.fetch = observedFetch as typeof fetch;
    } catch {}
  }

  const prototype = scope.XMLHttpRequest?.prototype;
  if (!prototype) return;
  const originalSend = prototype.send;
  prototype.send = function (
    this: XMLHttpRequest,
    ...args: Parameters<XMLHttpRequest["send"]>
  ) {
    this.addEventListener("load", () => {
      try {
        if (
          this.status < 200 ||
          this.status >= 300 ||
          !reading(
            this.responseURL,
            this.getResponseHeader("content-type"),
            this.getResponseHeader("content-length"),
          )
        )
          return;
        const type = this.responseType;
        if (type === "" || type === "text")
          report(this.responseURL, this.responseText);
        else if (type === "arraybuffer") {
          const text = textOf(this.response as ArrayBuffer);
          if (text !== undefined) report(this.responseURL, text);
        } else if (
          type === "json" &&
          Array.isArray((this.response as { events?: unknown } | null)?.events)
        )
          report(this.responseURL, JSON.stringify(this.response));
      } catch {}
    });
    return originalSend.apply(this, args);
  };
}
