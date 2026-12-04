import { CAPTION_RESPONSE_MAX_CHARS } from "./protocol";

export type CueWord = {
  start: number;
  text: string;
};

export type Cue = {
  start: number;
  end: number;
  text: string;
  words?: CueWord[];
};

export const CAPTION_FILE_LIMITS = {
  maxChars: CAPTION_RESPONSE_MAX_CHARS,
  maxCues: 20_000,
} as const;

const ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: "\u00a0",
  lrm: "\u200e",
  rlm: "\u200f",
};

const RUBY_ANNOTATION =
  /<(rt|rp)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|(?=<\/?(?:ruby|rt|rp)\b)|$)/gi;

export function decodeCueMarkup(markup: string) {
  return markup
    .replace(RUBY_ANNOTATION, "")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entity, name: string) => {
      if (name[0] === "#") {
        const code =
          name[1] === "x" || name[1] === "X"
            ? parseInt(name.slice(2), 16)
            : parseInt(name.slice(1), 10);
        return Number.isFinite(code) && code > 0 && code <= 0x10ffff
          ? String.fromCodePoint(code)
          : entity;
      }
      return ENTITIES[name.toLowerCase()] ?? entity;
    });
}

export function plainCueText(markup: string) {
  return decodeCueMarkup(markup)
    .split("\n")
    .map((line) => line.replace(/[ \t\u00a0]+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

export function clockSeconds(value: string): number | undefined {
  const match = /^\s*(?:(\d+):)?(\d{1,2}):(\d{1,2})(?:[.,](\d{1,3}))?\s*$/.exec(
    value,
  );
  if (!match) return undefined;
  const [, hours = "0", minutes, seconds, fraction = "0"] = match;
  return (
    Number(hours) * 3600 +
    Number(minutes) * 60 +
    Number(seconds) +
    Number(fraction.padEnd(3, "0")) / 1000
  );
}

export function finishCues(cues: Cue[]): Cue[] {
  return cues
    .filter(
      (cue) =>
        Number.isFinite(cue.start) &&
        Number.isFinite(cue.end) &&
        cue.start >= 0 &&
        cue.end > cue.start &&
        cue.text.trim(),
    )
    .slice(0, CAPTION_FILE_LIMITS.maxCues)
    .sort((a, b) => a.start - b.start || a.end - b.end);
}
