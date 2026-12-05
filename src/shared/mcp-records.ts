import { isRecord, recordOf, trimmedString } from "./values";

export type McpRecord = { title: string; url: string; description?: string };

const URL_KEYS = ["url", "uri", "link", "href"];
const TITLE_KEYS = ["title", "name", "headline"];
const DESCRIPTION_KEYS = [
  "snippet",
  "summary",
  "description",
  "excerpt",
  "excerpts",
  "highlights",
  "text",
  "content",
];
const MAX_DEPTH = 6;

export function isHttpUrl(value: string) {
  return /^https?:\/\//i.test(value);
}

function describe(value: unknown): string {
  if (typeof value === "string") return value.replace(/\s+/g, " ").trim();
  if (Array.isArray(value))
    return value.map(describe).filter(Boolean).join(" ");
  return "";
}

export function recordOfObject(
  item: Record<string, unknown>,
): McpRecord | undefined {
  const url = URL_KEYS.map((key) => trimmedString(item[key])).find(isHttpUrl);
  if (!url) return undefined;
  const title =
    TITLE_KEYS.map((key) => trimmedString(item[key])).find(Boolean) ||
    trimmedString(recordOf(item.metadata).title) ||
    url;
  const description = DESCRIPTION_KEYS.map((key) => describe(item[key])).find(
    Boolean,
  );
  return { title, url, ...(description ? { description } : {}) };
}

export function jsonRecords(value: unknown, depth = 0): McpRecord[] {
  if (depth > MAX_DEPTH) return [];
  if (Array.isArray(value))
    return value.flatMap((item) => jsonRecords(item, depth + 1));
  if (!isRecord(value)) return [];
  const own = recordOfObject(value);
  const nested = Object.values(value).flatMap((child) =>
    own && !Array.isArray(child) ? [] : jsonRecords(child, depth + 1),
  );
  return own ? [own, ...nested] : nested;
}
