import {
  Lexer,
  Marked,
  Parser,
  Renderer,
  type Links,
  type Token,
  type TokenizerAndRendererExtension,
  type TokenizerExtension,
  type Tokens,
} from "marked";
import markedCjkFriendly from "marked-cjk-friendly";
import markedFootnote from "marked-footnote";
import markedKatex from "marked-katex-extension";
import type { ChatSource } from "../../src/shared/types";

export type MarkdownConfig = {
  sources: ChatSource[];
  footnoteIdPrefix: string;
  footnoteHeading: string;
  footnoteBackLabel: string;
};

const KATEX_OPTIONS = {
  throwOnError: false,
  strict: "ignore",
  trust: false,
  nonStandard: false,
} as const;

function createMarked(config: MarkdownConfig) {
  return new Marked(
    { tokenizer: { html: () => undefined, tag: () => undefined } },
    markedCjkFriendly(),
    markedKatex(KATEX_OPTIONS),
    {
      extensions: [
        dollarInlineMath,
        bracketBlockMath,
        bracketInlineMath,
        citation(config),
      ],
    },
    markedFootnote({
      prefixId: config.footnoteIdPrefix,
      description: config.footnoteHeading,
      backRefLabel: config.footnoteBackLabel,
      headingClass: "visually-hidden",
    }),
  );
}

export function lexMarkdown(
  config: MarkdownConfig,
  text: string,
  links?: Links,
): Token[] & { links: Links } {
  const marked = createMarked(config);
  const lexer = new Lexer(marked.defaults);
  if (links) Object.assign(lexer.tokens.links, links);
  const tokens = lexer.lex(text);
  if (marked.defaults.walkTokens)
    marked.walkTokens(tokens, marked.defaults.walkTokens);
  return tokens;
}

export function markdownLinkTargets(config: MarkdownConfig, text: string) {
  const targets: string[] = [];
  createMarked(config).walkTokens(lexMarkdown(config, text), (token) => {
    if (token.type === "link") targets.push((token as Tokens.Link).href);
  });
  return targets;
}

export function renderMarkdownTokens(
  config: MarkdownConfig,
  tokens: Token[],
  renderer: Renderer,
) {
  return Parser.parse(tokens, { ...createMarked(config).defaults, renderer });
}

const STREAM_CHAR_ANIMATION_LIMIT = 80;
const VISIBLE_CHARACTER = /&(?:#\d{1,7}|#[xX][\da-fA-F]{1,6}|\w+);|[\s\S]/gu;

export function applyStreamingTextRenderer(
  renderer: Renderer,
  animatedFromChar: number,
) {
  let characterIndex = 0;
  let animatedIndex = 0;
  renderer.text = function (
    this: Renderer,
    token: Tokens.Text | Tokens.Escape,
  ) {
    if ("tokens" in token && token.tokens)
      return this.parser.parseInline(token.tokens);
    return Renderer.prototype.text
      .call(this, token)
      .replace(VISIBLE_CHARACTER, (character: string) => {
        if (
          characterIndex++ < animatedFromChar ||
          animatedIndex >= STREAM_CHAR_ANIMATION_LIMIT
        )
          return character;
        return `<span class="stream-char" style="--char-index:${animatedIndex++}">${character}</span>`;
      });
  };
}

const dollarInlineMath: TokenizerExtension = {
  name: "dollarInlineMath",
  level: "inline",
  tokenizer(text) {
    const dollars = /^\$+/.exec(text)?.[0];
    if (!dollars) return;
    const match =
      /^(\${1,2})(?!\$)((?:\\.|[^\\\n$])*?(?:\\.|[^\\\n$]))\1(?=[\s?!.,:？！。，：]|$)/.exec(
        text,
      );
    if (!match) return { type: "text", raw: dollars, text: dollars };
    return {
      type: "inlineKatex",
      raw: match[0],
      text: match[2].trim(),
      displayMode: match[1].length === 2,
    };
  },
};

const bracketInlineMath: TokenizerExtension = {
  name: "bracketInlineMath",
  level: "inline",
  start: (text) => text.search(/\\[([]/),
  tokenizer(text) {
    const match =
      /^\\\(((?:\\.|[^\\\n])+?)\\\)/.exec(text) ||
      /^\\\[((?:\\[^]|[^\\])+?)\\\]/.exec(text);
    if (!match?.[1].trim()) return;
    return {
      type: "inlineKatex",
      raw: match[0],
      text: match[1].trim(),
      displayMode: match[0].startsWith("\\["),
    };
  },
};

const bracketBlockMath: TokenizerExtension = {
  name: "bracketBlockMath",
  level: "block",
  tokenizer(text) {
    const match = /^ {0,3}\\\[((?:\\[^]|[^\\])+?)\\\][ \t]*(?:\n|$)/.exec(text);
    if (!match?.[1].trim()) return;
    return {
      type: "blockKatex",
      raw: match[0],
      text: match[1].trim(),
      displayMode: true,
    };
  },
};

function citation(config: MarkdownConfig): TokenizerAndRendererExtension {
  return {
    name: "citation",
    level: "inline",
    start: (text) => text.indexOf("[[cite:"),
    tokenizer(text) {
      const match = /^\[\[cite:([\w-]+)\]\]/.exec(text);
      if (match) return { type: "citation", raw: match[0], sourceId: match[1] };
    },
    renderer(token) {
      const source = config.sources.find((item) => item.id === token.sourceId);
      if (!source) return "";
      return `<button type="button" class="citation-chip" data-source-id="${escapeHtml(source.id)}" title="${escapeHtml(source.title)}">${escapeHtml(source.id.replace(/^source_/, ""))}</button>`;
    },
  };
}

export function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
