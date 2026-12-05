import { isHttpUrl, type McpRecord } from "./mcp-records";

const LINK_LINE =
  /^(?:[-*+]\s+|\d+[.)]\s+)?(?:[\p{L}][\p{L}\p{N} _-]{0,30}:(?!\/\/)\s*)?(?:\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)|<?(https?:\/\/[^\s>]+)>?)$/u;
const LINE_MARKER =
  /^(?:#{1,6}\s+|[-*+]\s+|\d+[.)]\s+)?(?:[\p{L}][\p{L}\p{N} _-]{0,30}:(?!\/\/)\s*)?/u;
const LABELLED = /^([\p{L}][\p{L}\p{N} _-]{0,30}):(?!\/\/)\s*(.*)$/u;
const RULE = /^(?:-{3,}|\*{3,}|_{3,})$/;
const FILLER = /^[.…\s-]*$/;
const METADATA_MAX_CHARS = 60;
const TITLE_LABELS = ["title", "name", "headline"];
const URL_LABELS = ["url", "link", "uri", "href"];
const DESCRIPTION_LABELS = ["summary", "description", "snippet"];

function unmark(line: string) {
  return line.replace(LINE_MARKER, "").trim();
}

function isMetadata(line: string) {
  const value = LABELLED.exec(line)?.[2];
  return value !== undefined && value.length < METADATA_MAX_CHARS;
}

function prose(lines: string[]) {
  return lines
    .filter((line) => !FILLER.test(line) && !isMetadata(line))
    .map(unmark)
    .join(" ");
}

function blocks(lines: string[]) {
  const result: string[][] = [[]];
  for (const line of lines) {
    if (RULE.test(line)) result.push([]);
    else result[result.length - 1].push(line);
  }
  return result.filter((block) => block.some(Boolean));
}

function labelledRecord(block: string[]): McpRecord | undefined {
  const fields = new Map<string, string>();
  let body = 0;
  const lines = [...block];
  while (lines[0] === "") lines.shift();
  for (const line of lines) {
    const match = LABELLED.exec(line);
    if (!match || !match[2]) break;
    const key = match[1].toLowerCase();
    if (!fields.has(key)) fields.set(key, match[2].trim());
    body++;
  }
  const url = URL_LABELS.map((key) => fields.get(key) ?? "")
    .map((value) => value.replace(/^<|>$/g, ""))
    .find(isHttpUrl);
  if (!url) return undefined;
  const description =
    DESCRIPTION_LABELS.map((key) => fields.get(key)).find(Boolean) ||
    prose(lines.slice(body));
  return {
    url,
    title: TITLE_LABELS.map((key) => fields.get(key)).find(Boolean) || url,
    ...(description ? { description } : {}),
  };
}

function linkRecords(lines: string[]): McpRecord[] {
  const links = lines.flatMap((line, index) => {
    const match = LINK_LINE.exec(line);
    if (!match) return [];
    let title = index - 1;
    while (title >= 0 && !lines[title]) title--;
    const titled = !match[1] && title >= 0 && !LINK_LINE.test(lines[title]);
    return [
      {
        index,
        url: match[2] || match[3],
        title: match[1] || (titled ? unmark(lines[title]) : ""),
        start: titled ? title : index,
      },
    ];
  });
  return links.map((link, at) => {
    const description = prose(
      lines.slice(link.index + 1, links[at + 1]?.start),
    );
    return {
      url: link.url,
      title: link.title.trim() || link.url,
      ...(description ? { description } : {}),
    };
  });
}

export function textRecords(text: string): McpRecord[] {
  const lines = text.split(/\r?\n/).map((line) => line.trim());
  return blocks(lines).flatMap(
    (block) => labelledRecord(block) ?? linkRecords(block),
  );
}
