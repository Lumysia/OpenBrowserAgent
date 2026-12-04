import type { Cue, CueWord } from "./cues";

export type SubtitleLine = {
  start: number;
  end: number;
  text: string;
  words?: CueWord[];
};

export const SEGMENT_LIMITS = {
  pauseSeconds: 0.6,
  wordSeconds: 1,
  maxWords: 32,
  maxChars: 200,
} as const;

type Piece = {
  start: number;
  end: number;
  text: string;
  spaced: boolean;
  timed: boolean;
};

const SENTENCE_END = /[.!?…。！？][\s"'”’)\]」』]*$/u;

const segmenter =
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? new Intl.Segmenter(undefined, { granularity: "word" })
    : undefined;

function wordCount(text: string) {
  if (!segmenter) return text.split(/\s+/).filter(Boolean).length;
  let count = 0;
  for (const part of segmenter.segment(text)) if (part.isWordLike) count++;
  return count;
}

export function segmentCues(cues: readonly Cue[]): SubtitleLine[] {
  const lines: SubtitleLine[] = [];
  let group: Piece[] = [];
  let words = 0;
  const flush = () => {
    if (!group.length) return;
    const parts = joinPieces(group);
    const text = parts.join("");
    if (text)
      lines.push({
        start: group[0]!.start,
        end: Math.max(...group.map((piece) => piece.end)),
        text,
        ...(group.some((piece) => piece.timed) && {
          words: group
            .map((piece, index) => ({
              start: piece.start,
              text: parts[index]!,
            }))
            .filter((word) => word.text),
        }),
      });
    group = [];
    words = 0;
  };
  for (const piece of pieces(cues)) {
    const last = group[group.length - 1];
    const count = wordCount(piece.text);
    if (
      last &&
      (SENTENCE_END.test(last.text.trim()) ||
        piece.start - last.end > SEGMENT_LIMITS.pauseSeconds ||
        words + count > SEGMENT_LIMITS.maxWords ||
        joinPieces([...group, piece]).join("").length > SEGMENT_LIMITS.maxChars)
    )
      flush();
    group.push(piece);
    words += count;
  }
  flush();
  for (let index = 0; index + 1 < lines.length; index++) {
    const line = lines[index]!;
    const next = lines[index + 1]!;
    if (line.end > next.start && next.start > line.start) line.end = next.start;
  }
  return lines;
}

function* pieces(cues: readonly Cue[]): Generator<Piece> {
  let previous: string[] = [];
  for (const cue of cues) {
    if (cue.words?.length) {
      const words = cue.words;
      for (let index = 0; index < words.length; index++) {
        const word = words[index]!;
        const next = words[index + 1]?.start ?? cue.end;
        yield {
          start: word.start,
          end: Math.min(next, word.start + SEGMENT_LIMITS.wordSeconds),
          text: word.text,
          spaced: index === 0,
          timed: true,
        };
      }
      previous = [];
      continue;
    }
    let lines = cue.text.split("\n");
    let repeated = Math.min(previous.length, lines.length - 1);
    while (
      repeated > 0 &&
      lines.slice(0, repeated).join("\n") !==
        previous.slice(previous.length - repeated).join("\n")
    )
      repeated--;
    previous = lines;
    lines = lines.slice(repeated);
    yield {
      start: cue.start,
      end: cue.end,
      text: lines.join(" "),
      spaced: true,
      timed: false,
    };
  }
}

function joinPieces(group: Piece[]) {
  const parts: string[] = [];
  let text = "";
  for (const piece of group) {
    let part = ((text && piece.spaced ? " " : "") + piece.text).replace(
      /\s+/g,
      " ",
    );
    if (!text || text.endsWith(" ")) part = part.trimStart();
    parts.push(part);
    text += part;
  }
  for (let index = parts.length - 1; index >= 0; index--) {
    parts[index] = parts[index]!.trimEnd();
    if (parts[index]) break;
  }
  return parts;
}
