import type { SubtitleLine } from "./segment";

export const SUBTITLE_WINDOW = {
  behindSeconds: 2,
  aheadSeconds: 120,
} as const;

function lastStartedIndex(lines: readonly SubtitleLine[], time: number) {
  let low = 0;
  let high = lines.length - 1;
  let found = -1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (lines[middle]!.start <= time) {
      found = middle;
      low = middle + 1;
    } else high = middle - 1;
  }
  return found;
}

export function lineAt(lines: readonly SubtitleLine[], time: number) {
  for (let index = lastStartedIndex(lines, time); index >= 0; index--) {
    const line = lines[index]!;
    if (line.end > time) return line;
    if (time - line.start > 60) break;
  }
  return undefined;
}

export function linesInWindow(lines: readonly SubtitleLine[], time: number) {
  const from = time - SUBTITLE_WINDOW.behindSeconds;
  const to = time + SUBTITLE_WINDOW.aheadSeconds;
  const result: SubtitleLine[] = [];
  let index = lastStartedIndex(lines, from);
  while (index > 0 && lines[index - 1]!.end > from) index--;
  for (index = Math.max(index, 0); index < lines.length; index++) {
    const line = lines[index]!;
    if (line.start > to) break;
    if (line.end > from) result.push(line);
  }
  return result;
}

export function wordsSaid(line: SubtitleLine, time: number) {
  const words = line.words;
  if (!words) return undefined;
  let count = 0;
  while (count < words.length && words[count]!.start <= time) count++;
  return count;
}
