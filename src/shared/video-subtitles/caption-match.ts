import type { Cue } from "./cues";

export const CAPTION_MATCH = {
  behindSeconds: 10,
  aheadSeconds: 3,
  minChars: 10,
  maxCueSeconds: 60,
} as const;

export function captionKey(text: string) {
  return text
    .normalize("NFKC")
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

export function cueKeyAround(cues: readonly Cue[], time: number) {
  const from = time - CAPTION_MATCH.behindSeconds;
  const to = time + CAPTION_MATCH.aheadSeconds;
  let low = 0;
  let high = cues.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (cues[middle]!.start <= to) low = middle + 1;
    else high = middle;
  }
  const near: string[] = [];
  for (let index = low - 1; index >= 0; index--) {
    const cue = cues[index]!;
    if (cue.start < from - CAPTION_MATCH.maxCueSeconds) break;
    if (cue.end >= from) near.push(cue.text);
  }
  return captionKey(near.reverse().join(" "));
}

export function isCaptionOf(text: string, key: string) {
  const value = captionKey(text);
  return (
    [...value].length >= CAPTION_MATCH.minChars &&
    /\p{L}/u.test(value) &&
    key.includes(value)
  );
}
