export const CAPTION_URL =
  /caption|subtitle|(^|[^a-z])subs?([^a-z]|$)|timedtext|transcript|\.(vtt|srt|ttml|dfxp)([?#]|$)|[?&](fmt|format)=(vtt|srt|ttml|dfxp|json3?)\b/i;
const CAPTION_TYPE = /\b(vtt|subrip|srt|ttml|ttaf)\b/i;
const SKIPPED_TYPE =
  /^(video|audio|image|font)\/|mpegurl|dash\+xml|event-stream/i;
const UNNAMED_TYPE = /^(application|binary)\/octet-stream\b/i;

export const CAPTION_PEEK_BYTES = 64;

export const CAPTION_READING = {
  read: "read",
  peek: "peek",
} as const;

export type CaptionReading =
  (typeof CAPTION_READING)[keyof typeof CAPTION_READING];

export type ResponseHead = {
  url: string;
  type: string | null;
  length: string | null;
};

export function captionReading(
  { url, type, length }: ResponseHead,
  maxChars: number,
): CaptionReading | undefined {
  if (Number(length) > maxChars) return undefined;
  if (type && SKIPPED_TYPE.test(type)) return undefined;
  if (type && UNNAMED_TYPE.test(type)) return CAPTION_READING.peek;
  return (!!type && CAPTION_TYPE.test(type)) || CAPTION_URL.test(url)
    ? CAPTION_READING.read
    : undefined;
}

export function startsLikeCaptions(head: string) {
  const start = head.replace(/^\uFEFF?\s*/, "");
  return (
    /^WEBVTT/.test(start) ||
    /^\d+[ \t]*\r?\n/.test(start) ||
    /^<(\?xml|([\w-]+:)?tt[\s>])/.test(start) ||
    start[0] === "{"
  );
}

export function looksLikeCaptions(text: string) {
  const head = text.slice(0, 2000).replace(/^\uFEFF?\s*/, "");
  return (
    /^WEBVTT/.test(head) ||
    /^\d+\s*\r?\n\s*\d+:\d+:\d+[,.]\d+\s+-->/.test(head) ||
    (head[0] === "<" && /<(\w+:)?tt[\s>]/.test(head)) ||
    (head[0] === "{" && /"tStartMs"\s*:/.test(head))
  );
}

export const IMAGE_REFERENCE =
  /^\S*(\.(jpe?g|png|webp|gif|avif|bmp)([?#]\S*)?|#xywh=[\w:.,]*)$/i;

const CUE_TEXT = /-->[^\r\n]*\r?\n[ \t]*([^\r\n]*)/g;

export function isThumbnailTrack(text: string) {
  let cues = 0;
  for (const [, line = ""] of text.matchAll(CUE_TEXT)) {
    const value = line.trim();
    if (!value) continue;
    if (!IMAGE_REFERENCE.test(value)) return false;
    cues++;
  }
  return cues > 0;
}

export function isCaptionText(text: string) {
  return looksLikeCaptions(text) && !isThumbnailTrack(text);
}
