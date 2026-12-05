import { canonicalJson } from "./sync/codec";
import { jsonRecords, type McpRecord } from "./mcp-records";
import { renderJson } from "./mcp-render";
import { textRecords } from "./mcp-text-records";
import { isRecord, recordOf, stringOf, trimmedString } from "./values";

export type McpResultView = { text: string; records: McpRecord[] };

function parseJson(text: string): unknown {
  const trimmed = text.trim();
  if (!/^[[{]/.test(trimmed)) return undefined;
  try {
    return JSON.parse(trimmed) as unknown;
  } catch {
    return undefined;
  }
}

function dataNote(kind: string, mime: string, data: string) {
  return `[${kind}${mime ? `: ${mime}` : ""}${data ? `, ${data.length} characters of encoded data` : ""}]`;
}

function linkParts(link: Record<string, unknown>) {
  const url = trimmedString(link.uri);
  if (!/^https?:\/\//i.test(url)) return undefined;
  const title = trimmedString(link.title) || trimmedString(link.name) || url;
  const description =
    trimmedString(link.description) || trimmedString(link.text);
  return { url, title, description };
}

function linkBlock(link: Record<string, unknown>): McpResultView {
  const parts = linkParts(link);
  if (!parts) return { text: "", records: [] };
  const { url, title, description } = parts;
  return {
    text: `[${title}](${url})${description ? ` — ${description}` : ""}`,
    records: [{ title, url, ...(description ? { description } : {}) }],
  };
}

function resourceBlock(resource: Record<string, unknown>): McpResultView {
  const link = linkBlock(resource);
  const body = stringOf(resource.text);
  const uri = trimmedString(resource.uri);
  if (body)
    return {
      text: [uri, body].filter(Boolean).join("\n"),
      records: link.records,
    };
  return {
    text:
      link.text ||
      dataNote(
        `resource ${uri}`.trim(),
        trimmedString(resource.mimeType),
        stringOf(resource.blob),
      ),
    records: link.records,
  };
}

function block(item: Record<string, unknown>, seen: Set<string>) {
  if (item.type === "text") {
    const text = stringOf(item.text);
    const parsed = parseJson(text);
    if (parsed === undefined) return { text, records: textRecords(text) };
    seen.add(canonicalJson(parsed));
    return { text: renderJson(parsed), records: jsonRecords(parsed) };
  }
  if (item.type === "resource_link") return linkBlock(item);
  if (item.type === "resource") return resourceBlock(recordOf(item.resource));
  if (item.type === "image" || item.type === "audio")
    return {
      text: dataNote(
        String(item.type),
        trimmedString(item.mimeType),
        stringOf(item.data),
      ),
      records: [],
    };
  return { text: renderJson(item), records: [] as McpRecord[] };
}

function dedupe(records: McpRecord[]) {
  const seen = new Set<string>();
  return records.filter((record) => {
    if (seen.has(record.url)) return false;
    seen.add(record.url);
    return true;
  });
}

export function viewMcpResult(result: unknown): McpResultView {
  const body = recordOf(result);
  const seen = new Set<string>();
  const parts = (Array.isArray(body.content) ? body.content : []).map((item) =>
    block(recordOf(item), seen),
  );
  const structured = isRecord(body.structuredContent)
    ? body.structuredContent
    : undefined;
  if (structured && !seen.has(canonicalJson(structured)))
    parts.push({
      text: renderJson(structured),
      records: jsonRecords(structured),
    });
  if (
    !parts.length &&
    result !== undefined &&
    result !== null &&
    !isRecord(result)
  )
    parts.push({ text: renderJson(result), records: jsonRecords(result) });
  if (!parts.length && isRecord(result) && !("content" in result))
    parts.push({ text: renderJson(result), records: jsonRecords(result) });
  return {
    text: parts
      .map((part) => part.text)
      .filter(Boolean)
      .join("\n\n"),
    records: dedupe(parts.flatMap((part) => part.records)),
  };
}
