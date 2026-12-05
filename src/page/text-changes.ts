import { BLOCK_TAGS, hasTag } from "../shared/dom-vocabulary";
import { compact } from "../shared/text";
import {
  children,
  clip,
  CONTROL_CANDIDATES,
  isHidden,
  isInteractive,
  isSkipped,
  roleOf,
} from "./dom";
import { OBSERVE_BEFORE_ACT_MS, watchMutations } from "./page-mutations";

const LIVE_ROLES = new Set(["status", "alert", "timer", "log", "marquee"]);
const TEXT_LINE_MAX_CHARS = 120;
const WAS_MAX_CHARS = 40;
const TICKING_LISTED = 2;
const STORED_MAX_CHARS = 400;
const BEFORE_SCREENS = 1;

export type PageTexts = { texts: Map<Element, string>; read: Set<Element> };

function liveRole(element: Element) {
  const role = roleOf(element);
  if (LIVE_ROLES.has(role)) return role;
  if (element.localName === "output") return "status";
  const live = element.getAttribute("aria-live");
  return live && live !== "off" ? "live" : "";
}

function blockOf(
  element: Element,
  blocks = new Map<Element, Element>(),
): Element {
  const known = blocks.get(element);
  if (known) return known;
  const parent =
    element.parentElement ||
    ((element.getRootNode() as ShadowRoot).host ?? null);
  const found =
    !parent ||
    hasTag(element, BLOCK_TAGS) ||
    element.hasAttribute("role") ||
    element.hasAttribute("aria-live") ||
    element.localName === "output" ||
    element.localName.includes("-") ||
    !!element.shadowRoot
      ? element
      : blockOf(parent, blocks);
  blocks.set(element, found);
  return found;
}

let mutations: ReturnType<typeof watchMutations> | undefined;

const SETTLE = {
  quietMs: 250,
  afterChangeQuietMs: 600,
  maxMs: 3_000,
  pollMs: 200,
} as const;

export function watchPage() {
  mutations ??= watchMutations((element) => blockOf(element));
  return mutations;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function observeBeforeAct() {
  const wait = OBSERVE_BEFORE_ACT_MS - watchPage().watchedFor();
  if (wait > 0) await sleep(wait);
}

export async function settle() {
  const watch = watchPage();
  const end = performance.now() + SETTLE.maxMs;
  while (performance.now() < end) {
    const wanted = watch.changed() ? SETTLE.afterChangeQuietMs : SETTLE.quietMs;
    const quiet = watch.quietFor();
    if (quiet >= wanted) return;
    await sleep(Math.min(wanted - quiet, SETTLE.pollMs));
  }
}

export function changedSinceBegin() {
  return !!mutations?.changed();
}

function readTexts(screens: number): PageTexts {
  const top = -innerHeight * screens;
  const bottom = innerHeight * (1 + screens);
  const parts = new Map<Element, string[]>();
  const read = new Set<Element>();
  const blocks = new Map<Element, Element>();
  const walk = (node: Node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent || "";
      const parent = node.parentElement;
      if (!parent || !text.trim()) return;
      const block = blockOf(parent, blocks);
      const list = parts.get(block);
      if (list) list.push(text);
      else parts.set(block, [text]);
      return;
    }
    if (!(node instanceof Element) || isSkipped(node)) return;
    if (node.matches(CONTROL_CANDIDATES)) {
      const role = roleOf(node);
      if (isInteractive(node, role) && role !== "link") return;
    }
    const rect = node.getBoundingClientRect();
    if ((rect.width || rect.height) && (rect.bottom < top || rect.top > bottom))
      return;
    read.add(node);
    for (const child of children(node)) walk(child);
  };
  walk(document.body || document.documentElement);
  const texts = new Map<Element, string>();
  for (const [block, list] of parts) {
    const text = compact(list.join(" "));
    if (text && !isHidden(block))
      texts.set(block, text.slice(0, STORED_MAX_CHARS));
  }
  return { texts, read };
}

export function beginTexts(): PageTexts {
  watchPage().begin();
  return readTexts(BEFORE_SCREENS);
}

function inView(element: Element) {
  const rect = element.getBoundingClientRect();
  return (
    rect.width > 0 &&
    rect.height > 0 &&
    rect.bottom >= 0 &&
    rect.top <= innerHeight &&
    rect.right >= 0 &&
    rect.left <= innerWidth
  );
}

const label = (block: Element) =>
  liveRole(block) || (roleOf(block) === "heading" ? "heading" : "text");

type Found = { block: Element; text: string; was?: string; rank: number };

export function textChanges(
  before: PageTexts,
  skip: Element[],
  listed: number,
) {
  mutations?.end();
  const found: Found[] = [];
  const ticking: string[] = [];
  for (const [block, text] of readTexts(0).texts) {
    const was = before.texts.get(block);
    if (was === text || !inView(block)) continue;
    if (skip.some((root) => root.contains(block))) continue;
    if (!before.read.has(block) && !mutations?.touched(block)) continue;
    if (mutations?.restless(block)) {
      ticking.push(`${label(block)}: ${clip(text, WAS_MAX_CHARS)}`);
      continue;
    }
    const rank = liveRole(block) ? 0 : label(block) === "heading" ? 1 : 2;
    found.push({ block, text, was, rank });
  }
  const shown = new Set(
    [...found].sort((a, b) => a.rank - b.rank).slice(0, listed),
  );
  const line = (item: Found) =>
    `- ${label(item.block)}: ${clip(item.text, TEXT_LINE_MAX_CHARS)}${item.was === undefined ? "" : ` (was: ${clip(item.was, WAS_MAX_CHARS)})`}`;
  const lines: string[] = [];
  const group = (title: string, items: Found[]) => {
    if (items.length) lines.push(title, ...items.map(line));
  };
  group(
    "New text:",
    found.filter((item) => item.was === undefined && shown.has(item)),
  );
  group(
    "Text changed:",
    found.filter((item) => item.was !== undefined && shown.has(item)),
  );
  if (found.length > shown.size)
    lines.push(`- … ${found.length - shown.size} more (take a snapshot)`);
  return {
    lines,
    ticking: ticking.length
      ? [
          `Changing on its own, not counted as an effect: ${ticking.slice(0, TICKING_LISTED).join("; ")}`,
        ]
      : [],
  };
}
