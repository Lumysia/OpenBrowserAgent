type Boundary = "grapheme" | "word";

export type TextLimits = {
  maxChars?: number;
  maxBytes?: number;
  boundary?: Boundary;
};

const encoder = new TextEncoder();
const segmenters: Partial<Record<Boundary, Intl.Segmenter>> = {};

export function utf8Length(text: string) {
  return encoder.encode(text).length;
}

function partsOf(text: string, boundary: Boundary) {
  if (typeof Intl.Segmenter !== "function") return Array.from(text);
  segmenters[boundary] ??= new Intl.Segmenter(undefined, {
    granularity: boundary,
  });
  return Array.from(segmenters[boundary].segment(text), (part) => part.segment);
}

export function cutText(text: string, limits: TextLimits) {
  const {
    maxChars = Infinity,
    maxBytes = Infinity,
    boundary = "grapheme",
  } = limits;
  if (text.length <= maxChars && utf8Length(text) <= maxBytes) return text;
  let kept = "";
  let bytes = 0;
  for (const part of partsOf(text, boundary)) {
    const size = utf8Length(part);
    if (kept.length + part.length > maxChars || bytes + size > maxBytes) break;
    kept += part;
    bytes += size;
  }
  if (!kept && boundary !== "grapheme")
    return cutText(text, { ...limits, boundary: "grapheme" });
  return kept;
}

const ELLIPSIS = "…";

export function ellipsize(
  text: string,
  maxChars: number,
  boundary: Boundary = "word",
) {
  if (text.length <= maxChars) return text;
  const cut = cutText(text, {
    maxChars: maxChars - ELLIPSIS.length,
    boundary,
  }).trimEnd();
  return `${cut}${ELLIPSIS}`;
}
