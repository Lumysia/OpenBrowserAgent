import { TOOL_OUTPUT_SOURCES } from "./tool-results";
import { SOURCE_SNIPPET_MAX_CHARS, SOURCE_TITLE_MAX_CHARS } from "./config";
import {
  CHAT_PART_STATE,
  isToolPartType,
  type ChatPart,
  type ChatSource,
} from "./types";
import { recordOf } from "./values";

export function mergeChatSources(
  current: ChatSource[] = [],
  next: ChatSource[],
) {
  const merged = [...current];
  const known = new Set(merged.map(sourceKey));
  for (const source of next) {
    const key = sourceKey(source);
    if (known.has(key)) continue;
    known.add(key);
    merged.push({ ...source, id: `source_${merged.length + 1}` });
  }
  return merged.length === current.length ? current : merged;
}

export function assignChatSources(
  current: ChatSource[] = [],
  next: ChatSource[],
) {
  const merged = mergeChatSources(current, next);
  const byKey = new Map(merged.map((source) => [sourceKey(source), source]));
  const cited = [
    ...new Set(next.map((source) => byKey.get(sourceKey(source))!)),
  ];
  return {
    sources: merged,
    added: merged.slice(current.length),
    cited,
  };
}

export function extractSourcesFromPart(part?: ChatPart): ChatSource[] {
  if (!part || !isToolPartType(part.type)) return [];
  if (part.state !== CHAT_PART_STATE.outputAvailable) return [];
  const output = recordOf(part.output);
  const sources = output[TOOL_OUTPUT_SOURCES];
  return Array.isArray(sources)
    ? sources
        .map((source) => recordOf(source) as unknown as ChatSource)
        .filter((source) => source.id && source.title)
    : [];
}

export function dedupeSources(sources: ChatSource[]) {
  const seen = new Set<string>();
  return sources.filter((source) => {
    const key = sourceKey(source);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function renderSourcesForPrompt(sources: ChatSource[] = []) {
  if (!sources.length) return "";
  return `<sources>\n${sources.map(renderSourceLine).join("\n")}\n</sources>`;
}

function renderSourceLine(source: ChatSource) {
  return `- [${source.id}] ${source.title}${source.url ? ` ${source.url}` : ""}`;
}

function sourceKey(source: ChatSource) {
  return source.url || `${source.kind}:${source.tabId || ""}:${source.title}`;
}

export function compactSource(source: ChatSource): ChatSource {
  return {
    ...source,
    title: source.title.slice(0, SOURCE_TITLE_MAX_CHARS),
    snippet:
      source.snippet
        ?.replace(/\s+/g, " ")
        .trim()
        .slice(0, SOURCE_SNIPPET_MAX_CHARS) || undefined,
  };
}
