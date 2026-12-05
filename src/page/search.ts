import { queryPattern } from "../shared/text";
import { resolveRef } from "./refs";
import { snapshotLines } from "./snapshot";

const LINE_WINDOW = 300;
const PREFIX_MAX_CHARS = 40;

const STRUCTURE = [
  /^\s*- (?:file input|[\w-]+)/g,
  /(?<=\[e\d+\] )h[1-6](?=:)/g,
  /\[e\d+\]/g,
  /\(\d+ (?:items|rows)\)/g,
  /(?<=\[)(?:file input|[\w-]+)(?= "| e\d+[\] ]| \(no alt\))/g,
  /(?<= )e\d+(?=[\] ])/g,
  /(?<=\]\()e\d+/g,
];

export function contentOf(line: string) {
  let content = line;
  for (const pattern of STRUCTURE)
    content = content.replace(pattern, (token) => " ".repeat(token.length));
  return content;
}

export function findLines(query: string, limit: number, ref?: string) {
  const root = ref ? resolveRef(ref) : document.body;
  const { lines } = snapshotLines(root, { mode: "all", textMax: Infinity });
  return matchLines(
    lines.map((line) => line.text),
    query,
    limit,
  );
}

export function matchLines(lines: string[], query: string, limit: number) {
  const matcher = toMatcher(query);
  const matches: string[] = [];
  let matchingLines = 0;
  let occurrences = 0;
  for (const text of lines) {
    const { index, count } = matcher(contentOf(text));
    if (index < 0) continue;
    matchingLines++;
    occurrences += count;
    if (matches.length < limit) matches.push(window(text, index));
  }
  return { matches, matchingLines, occurrences, scanned: lines.length };
}

type Matcher = (text: string) => { index: number; count: number };

function toMatcher(query: string): Matcher {
  const pattern = queryPattern(query);
  return (text) => {
    const hits = [...text.matchAll(pattern)];
    return { index: hits[0]?.index ?? -1, count: hits.length };
  };
}

function window(text: string, index: number) {
  if (text.length <= LINE_WINDOW) return text;
  const head = text.slice(0, text.indexOf(":") + 1 || PREFIX_MAX_CHARS);
  const start = Math.max(head.length, index - LINE_WINDOW / 2);
  return `${head} …${text.slice(start, start + LINE_WINDOW)}…`;
}
