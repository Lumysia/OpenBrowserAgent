import { ellipsize } from "./text-limit";
import { isRecord } from "./values";
import { recordOfObject } from "./mcp-records";

const MAX_DEPTH = 8;
const INLINE_LIST_MAX_CHARS = 120;
const ENCODED_RUN = /^[A-Za-z0-9+/=_-]{1500,}$/;

function scalar(value: unknown) {
  if (typeof value !== "string") return String(value);
  return ENCODED_RUN.test(value)
    ? `[${value.length} characters of encoded data]`
    : value;
}

function empty(value: unknown) {
  return (
    value === null ||
    value === undefined ||
    value === "" ||
    (Array.isArray(value) && !value.length) ||
    (isRecord(value) && !Object.keys(value).length)
  );
}

const indent = (lines: string[]) => lines.map((line) => `  ${line}`);

function entryLines(key: string, value: unknown, depth: number): string[] {
  if (empty(value)) return [];
  if (typeof value !== "object") {
    const text = scalar(value);
    return text.includes("\n")
      ? [`${key}:`, ...indent(text.split("\n"))]
      : [`${key}: ${text}`];
  }
  if (Array.isArray(value) && value.every((item) => typeof item !== "object")) {
    const inline = value.map(scalar).join(", ");
    if (inline.length <= INLINE_LIST_MAX_CHARS && !inline.includes("\n"))
      return [`${key}: ${inline}`];
  }
  return [`${key}:`, ...indent(valueLines(value, depth + 1))];
}

function objectLines(item: Record<string, unknown>, depth: number) {
  return Object.entries(item).flatMap(([key, value]) =>
    entryLines(key, value, depth),
  );
}

function recordLines(item: Record<string, unknown>, depth: number) {
  const record = recordOfObject(item);
  if (!record) return objectLines(item, depth);
  const rest = Object.fromEntries(
    Object.entries(item).filter(
      ([, value]) => value !== record.url && value !== record.title,
    ),
  );
  return [`[${record.title}](${record.url})`, ...objectLines(rest, depth)];
}

function itemLines(item: unknown, depth: number) {
  const lines = isRecord(item)
    ? recordLines(item, depth)
    : valueLines(item, depth + 1);
  return lines.length ? [`- ${lines[0]}`, ...indent(lines.slice(1))] : [];
}

function valueLines(value: unknown, depth: number): string[] {
  if (depth > MAX_DEPTH) return [ellipsize(JSON.stringify(value), 200)];
  if (Array.isArray(value))
    return value.flatMap((item) => itemLines(item, depth));
  if (isRecord(value)) return recordLines(value, depth);
  return empty(value) ? [] : scalar(value).split("\n");
}

export function renderJson(value: unknown) {
  return valueLines(value, 0).join("\n");
}
