import { IMAGE_REFERENCE } from "../caption-filter";
import {
  clockSeconds,
  decodeCueMarkup,
  finishCues,
  plainCueText,
  type Cue,
  type CueWord,
} from "../cues";

const TIMING = /^\s*(\S+)\s+-->\s+(\S+)/;
const INLINE_TIME = /<((?:\d+:)?\d{1,2}:\d{1,2}[.,]\d{1,3})>/g;

export function looksLikeWebVtt(text: string) {
  return /^\uFEFF?WEBVTT(?:[ \t]|\r?\n|$)/.test(text);
}

export function looksLikeSrt(text: string) {
  return /^\uFEFF?\s*\d+[ \t]*\r?\n[ \t]*\d{1,2}:\d{2}:\d{2}[,.]\d{1,3}[ \t]+-->/.test(
    text,
  );
}

export function parseWebVtt(text: string): Cue[] {
  return parseBlocks(text, true);
}

export function parseSrt(text: string): Cue[] {
  return parseBlocks(text, false);
}

function parseBlocks(text: string, vtt: boolean): Cue[] {
  const blocks = text.replace(/^\uFEFF/, "").split(/\r?\n[ \t]*\r?\n/);
  const cues: Cue[] = [];
  for (const block of blocks) {
    const lines = block.split(/\r?\n/);
    const at = lines.findIndex((line) => line.includes("-->"));
    if (at < 0 || at > 1) continue;
    const timing = TIMING.exec(lines[at]!);
    if (!timing) continue;
    const start = clockSeconds(timing[1]!);
    const end = clockSeconds(timing[2]!);
    if (start === undefined || end === undefined) continue;
    const payload = lines
      .slice(at + 1)
      .join("\n")
      .replace(/\s+$/, "");
    const markup = vtt ? payload : payload.replace(/\{\\[^}]*\}/g, "");
    const cue: Cue = { start, end, text: plainCueText(markup) };
    if (IMAGE_REFERENCE.test(cue.text)) continue;
    const words = vtt ? inlineWords(markup, start) : undefined;
    if (words) cue.words = words;
    cues.push(cue);
  }
  return finishCues(cues);
}

function inlineWords(markup: string, start: number): CueWord[] | undefined {
  if (!markup.match(INLINE_TIME)) return undefined;
  const words: CueWord[] = [];
  let time = start;
  let last = 0;
  const push = (part: string) => {
    const text = decodeCueMarkup(part).replace(/\s+/g, " ");
    if (text.trim()) words.push({ start: time, text });
  };
  for (const match of markup.matchAll(INLINE_TIME)) {
    push(markup.slice(last, match.index));
    time = clockSeconds(match[1]!) ?? time;
    last = match.index! + match[0].length;
  }
  push(markup.slice(last));
  return words.length > 1 ? words : undefined;
}
