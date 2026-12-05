import { REF_SOURCE } from "./page-refs";
import { queryPattern } from "./text";

const LINE_WINDOW = 300;
const PREFIX_MAX_CHARS = 40;

const STRUCTURE = [
  /^\s*- (?:file input|[\w-]+)/g,
  new RegExp(String.raw`(?<=\[${REF_SOURCE}\] )h[1-6](?=:)`, "g"),
  new RegExp(String.raw`\[${REF_SOURCE}\]`, "g"),
  /\(\d+ (?:items|rows)\)/g,
  new RegExp(
    String.raw`(?<=\[)(?:file input|[\w-]+)(?= "| ${REF_SOURCE}[\] ]| \(no alt\))`,
    "g",
  ),
  new RegExp(String.raw`(?<= )${REF_SOURCE}(?=[\] ])`, "g"),
  new RegExp(String.raw`(?<=\]\()${REF_SOURCE}`, "g"),
];

export function contentOf(line: string) {
  let content = line;
  for (const pattern of STRUCTURE)
    content = content.replace(pattern, (token) => " ".repeat(token.length));
  return content;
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
    if (matches.length < limit) matches.push(around(text, index));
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

function around(text: string, index: number) {
  if (text.length <= LINE_WINDOW) return text;
  const head = text.slice(0, text.indexOf(":") + 1 || PREFIX_MAX_CHARS);
  const start = Math.max(head.length, index - LINE_WINDOW / 2);
  return `${head} …${text.slice(start, start + LINE_WINDOW)}…`;
}
