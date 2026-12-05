import { findSource } from "../../src/shared/chat-sources";
import type { ChatSource } from "../../src/shared/types";
import { markdownLinkTargets } from "./markdown-engine";

const LEGACY_CITATION = /\[\[cite:([\w-]+)\]\]/g;

export function linkedSources(text: string, sources: ChatSource[]) {
  if (!text || !sources.length) return [];
  const found = new Set<ChatSource>();
  const config = {
    sources,
    footnoteIdPrefix: "",
    footnoteHeading: "",
    footnoteBackLabel: "",
  };
  for (const href of markdownLinkTargets(config, text)) {
    const source = findSource(sources, href);
    if (source) found.add(source);
  }
  for (const [, id] of text.matchAll(LEGACY_CITATION)) {
    const source = sources.find((item) => item.id === id);
    if (source) found.add(source);
  }
  return [...found];
}
