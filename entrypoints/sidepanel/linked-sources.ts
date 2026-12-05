import { marked } from "marked";
import { findSource } from "../../src/shared/chat-sources";
import type { ChatSource } from "../../src/shared/types";

const LEGACY_CITATION = /\[\[cite:([\w-]+)\]\]/g;

export function linkedSources(text: string, sources: ChatSource[]) {
  if (!text || !sources.length) return [];
  const found = new Set<ChatSource>();
  marked.walkTokens(marked.lexer(text), (token) => {
    if (token.type !== "link") return;
    const source = findSource(sources, token.href);
    if (source) found.add(source);
  });
  for (const [, id] of text.matchAll(LEGACY_CITATION)) {
    const source = sources.find((item) => item.id === id);
    if (source) found.add(source);
  }
  return [...found];
}
