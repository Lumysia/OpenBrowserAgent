import { TOOL_OUTPUT_SOURCES } from "./tool-results";
import {
  SOURCE_SNIPPET_MAX_CHARS,
  SOURCE_TITLE_MAX_CHARS,
  SOURCE_URL_MAX_CHARS,
  VISITED_SNIPPET_MAX_CHARS,
} from "./config";
import {
  CHAT_PART_STATE,
  isToolPartType,
  type AttachmentTab,
  type ChatPart,
  type ChatSource,
  type SelectedElement,
  type SelectedText,
} from "./types";
import { recordOf } from "./values";

const VISITABLE_URL = /^(https?|file):/i;

export function isVisitableUrl(url?: string): url is string {
  return !!url && url.length <= SOURCE_URL_MAX_CHARS && VISITABLE_URL.test(url);
}

export function normalizeSourceUrl(url: string) {
  try {
    const parsed = new URL(url);
    parsed.hash = "";
    return parsed.href;
  } catch {
    return url.trim();
  }
}

function sourceUrls(source: ChatSource) {
  return [source.url, ...(source.aliases || [])]
    .filter((url): url is string => !!url)
    .map(normalizeSourceUrl);
}

function sourceKey(source: ChatSource) {
  return (
    sourceUrls(source)[0] ??
    `${source.kind}:${source.tabId || ""}:${source.title}`
  );
}

export function findSource(sources: ChatSource[], url: string) {
  const wanted = normalizeSourceUrl(url);
  return sources.find((source) => sourceUrls(source).includes(wanted));
}

function joinSource(known: ChatSource, next: ChatSource): ChatSource {
  const aliases = [
    ...new Set(
      [...sourceUrls(known), ...sourceUrls(next)].filter(
        (url) => url !== sourceUrls(known)[0],
      ),
    ),
  ];
  const visited = known.kind === "search" && next.kind !== "search";
  return {
    ...known,
    ...(visited ? { kind: next.kind, title: next.title } : {}),
    tabId: known.tabId ?? next.tabId,
    snippet: known.snippet || next.snippet,
    ...(aliases.length ? { aliases } : {}),
  };
}

function nextSourceNumber(sources: ChatSource[]) {
  const numbers = sources.map((source) =>
    Number(/^source_(\d+)$/.exec(source.id)?.[1] ?? 0),
  );
  return Math.max(0, ...numbers) + 1;
}

export function mergeChatSources(
  current: ChatSource[] = [],
  next: ChatSource[],
) {
  const merged = [...current];
  const byUrl = new Map<string, number>();
  merged.forEach((source, index) =>
    sourceUrls(source).forEach((url) => byUrl.set(url, index)),
  );
  let changed = false;
  for (const source of next) {
    const index = sourceUrls(source)
      .map((url) => byUrl.get(url))
      .find((found) => found !== undefined);
    if (index === undefined) {
      const added = { ...source, id: `source_${nextSourceNumber(merged)}` };
      merged.push(added);
      sourceUrls(added).forEach((url) => byUrl.set(url, merged.length - 1));
      changed = true;
      continue;
    }
    const joined = joinSource(merged[index], source);
    if (JSON.stringify(joined) === JSON.stringify(merged[index])) continue;
    merged[index] = joined;
    sourceUrls(joined).forEach((url) => byUrl.set(url, index));
    changed = true;
  }
  return changed ? merged : current;
}

type ContextPage = { url?: string; title?: string; tabId?: number };

export function contextSources(context: {
  tabs: AttachmentTab[];
  texts: SelectedText[];
  elements: SelectedElement[];
}): ChatSource[] {
  const pages: ContextPage[] = [
    ...context.tabs.map((tab) => ({
      url: tab.url,
      title: tab.title,
      tabId: tab.id,
    })),
    ...context.texts.map((text) => ({
      url: text.pageUrl,
      title: text.pageTitle,
      tabId: text.tabId,
    })),
    ...context.elements.map((element) => ({ url: element.pageUrl })),
  ];
  const createdAt = Date.now();
  return pages.flatMap((page) =>
    page.url && /^https?:/i.test(page.url)
      ? [
          {
            id: "",
            kind: "page" as const,
            title: page.title || page.url,
            url: page.url,
            tabId: page.tabId,
            createdAt,
          },
        ]
      : [],
  );
}

export function visitedListing(sources: ChatSource[]) {
  return sources
    .filter((source) => source.url)
    .map((source) =>
      [
        `${source.title}${source.kind === "search" ? " [search result, not opened]" : ""}`,
        source.url,
        source.snippet?.slice(0, VISITED_SNIPPET_MAX_CHARS),
      ]
        .filter(Boolean)
        .join(" | "),
    )
    .join("\n");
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
