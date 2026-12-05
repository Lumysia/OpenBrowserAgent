const LEGACY_CITE = /\[\[cite:[^\]]+\]\]/g;
const MARKDOWN_LINK = /\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/g;

export function answerSources(answer) {
  return {
    cites: new Set(answer.match(LEGACY_CITE) || []).size,
    links: new Set([...answer.matchAll(MARKDOWN_LINK)].map((match) => match[1]))
      .size,
  };
}

export function citedSources(answer) {
  const { cites, links } = answerSources(answer);
  return Math.max(cites, links);
}
