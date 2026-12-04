import type { Links, Token } from "marked";
import type { Footnotes } from "marked-footnote";
import remend from "remend";
import { lexMarkdown, type MarkdownConfig } from "./markdown-engine";

export type MarkdownBlock = {
  key: string;
  start: number;
  end: number;
  derived: boolean;
  hasCode: boolean;
  tokens: Token[];
  signature: string;
};

export type MarkdownBlocks = {
  blocks: MarkdownBlock[];
  finished: {
    source: string;
    blocks: MarkdownBlock[];
    links: Links;
    definitions: Definitions;
    context: string;
  };
};

type Definitions = { links: string[][]; footnotes: string[] };
const EMPTY_DEFINITIONS: Definitions = { links: [], footnotes: [] };

const REMEND_OPTIONS = {
  linkMode: "text-only",
  htmlTags: false,
  comparisonOperators: false,
  singleTilde: false,
} as const;

const CONTINUED_AFTER_BLANK_LINE = new Set(["list", "footnote"]);

export function splitMarkdownBlocks(
  config: MarkdownConfig,
  text: string,
  streaming: boolean,
  previous?: MarkdownBlocks,
): MarkdownBlocks {
  const source = text.replace(/\r\n?/g, "\n");
  const reusable = previous?.finished;
  if (
    streaming &&
    reusable?.source &&
    !reusable.definitions.footnotes.length &&
    source.startsWith(reusable.source)
  ) {
    const base = reusable.source.length;
    const tail = lexMarkdown(config, source.slice(base), reusable.links);
    const result = assemble(
      config,
      source,
      true,
      reusable.blocks,
      reusable.definitions,
      tail,
      base,
    );
    if (result.finished.context === reusable.context)
      return reuseBlocks(previous, result);
  }
  const tokens = lexMarkdown(config, source);
  return reuseBlocks(
    previous,
    assemble(config, source, streaming, [], EMPTY_DEFINITIONS, tokens, 0),
  );
}

function assemble(
  config: MarkdownConfig,
  source: string,
  streaming: boolean,
  finishedBlocks: MarkdownBlock[],
  known: Definitions,
  tokens: Token[] & { links: Links },
  base: number,
): MarkdownBlocks {
  let footnotes: Footnotes | undefined;
  const blocks: MarkdownBlock[] = [];
  let offset = base;
  for (const token of tokens) {
    if (token.type === "footnotes") {
      footnotes = token as unknown as Footnotes;
      continue;
    }
    if (!token.raw) continue;
    const start = offset;
    offset += token.raw.length;
    const last = blocks.at(-1);
    if (token.type === "space" && last) {
      last.tokens.push(token);
      last.end = offset;
    } else
      blocks.push({
        key: `block:${start}`,
        start,
        end: offset,
        derived: false,
        hasCode: false,
        tokens: [token],
        signature: "",
      });
  }

  const [open, last] = blocks.slice(-2);
  if (
    streaming &&
    open &&
    last &&
    CONTINUED_AFTER_BLANK_LINE.has(open.tokens[0].type)
  ) {
    open.tokens.push(...last.tokens);
    open.end = last.end;
    blocks.pop();
  }

  const liveIndex = streaming ? blocks.length - 1 : -1;
  const finishedTokens = blocks.flatMap((block, index) =>
    index === liveIndex ? [] : block.tokens,
  );
  const found = definitions(finishedTokens, {
    links: [...known.links],
    footnotes: [...known.footnotes],
  });
  const context = JSON.stringify(found);
  blocks.forEach((block, index) => {
    const blockText = source.slice(block.start, block.end);
    const live = index === liveIndex;
    block.signature = `${blockContext(blockText, found)}\n${live ? "live" : "final"}\n${blockText}`;
    block.hasCode = hasCode(block.tokens);
    if (!live) return;
    const repaired = remend(blockText, REMEND_OPTIONS);
    if (repaired !== blockText)
      block.tokens = lexMarkdown(config, repaired, tokens.links);
  });

  const all = [...finishedBlocks, ...blocks];
  const finished = all.slice(0, streaming ? -1 : undefined);
  const notes = footnotes?.items.filter((item) =>
    found.footnotes.includes(item.label),
  );
  if (footnotes && notes?.length)
    all.push({
      key: "footnotes",
      start: offset,
      end: offset,
      derived: true,
      hasCode: true,
      tokens: [{ ...footnotes, items: notes } as unknown as Token],
      signature: `${context}\n${JSON.stringify(
        notes.map((item) => [item.label, item.refs.length, item.raw]),
      )}`,
    });
  return {
    blocks: all,
    finished: {
      source: source.slice(0, finished.at(-1)?.end ?? 0),
      blocks: finished,
      links: Object.fromEntries(
        found.links.map(([tag, href, title]) => [tag, { href, title }]),
      ),
      definitions: found,
      context,
    },
  };
}

function blockContext(text: string, found: Definitions) {
  const lower = text.toLowerCase();
  const links = found.links.filter(([tag]) => lower.includes(`[${tag}]`));
  const footnotes = lower.includes("[^") ? found.footnotes : [];
  return links.length || footnotes.length
    ? JSON.stringify([links, footnotes])
    : "";
}

function definitions(tokens: Token[], found: Definitions) {
  for (const token of tokens) {
    if (token.type === "def")
      found.links.push([token.tag, token.href, token.title]);
    else if (token.type === "footnote") found.footnotes.push(token.label);
    if ("items" in token && Array.isArray(token.items))
      definitions(token.items, found);
    if ("tokens" in token && Array.isArray(token.tokens))
      definitions(token.tokens, found);
  }
  return found;
}

function hasCode(tokens: Token[]): boolean {
  return tokens.some(
    (token) =>
      token.type === "code" ||
      ("items" in token &&
        Array.isArray(token.items) &&
        hasCode(token.items)) ||
      ("tokens" in token &&
        Array.isArray(token.tokens) &&
        hasCode(token.tokens)),
  );
}

function reuseBlocks(
  previous: MarkdownBlocks | undefined,
  result: MarkdownBlocks,
): MarkdownBlocks {
  if (!previous) return result;
  const cached = new Map(previous.blocks.map((block) => [block.key, block]));
  const reuse = (block: MarkdownBlock) => {
    const old = cached.get(block.key);
    return old && old.signature === block.signature ? old : block;
  };
  return {
    blocks: result.blocks.map(reuse),
    finished: {
      ...result.finished,
      blocks: result.finished.blocks.map(reuse),
    },
  };
}
