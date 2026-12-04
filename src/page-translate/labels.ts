import { hasTag, MEDIA_TAGS } from "../shared/dom-vocabulary";
import { compact, wordCount } from "../shared/text";
import { isTextBlock } from "./chrome";
import { isDecorative } from "./dom-rules";
import { metadataOf } from "./metadata";
import { originalContent, originalText } from "./originals";

const LINK_SELECTOR = "a";

export function labelsOf(
  parent: Element,
  nodes: Node[],
  text: string,
  wrapper: Element | undefined,
) {
  const links = linksIn(nodes);
  const link = parent.closest(LINK_SELECTOR);
  const name =
    !!parent.closest(CITATION_SELECTOR) ||
    inDateRow(parent, text) ||
    afterPicture(nodes[0], wrapper ?? parent, text) ||
    (links.count > 1 && links.mostly) ||
    (!!link && inLinkList(wrapper ?? link));
  const metadata = metadataOf(text, {
    language: parent.closest("[lang]")?.getAttribute("lang") || undefined,
    label: name || !!link || links.mostly,
    name,
  });
  if (metadata) return metadata;
  const action = !!wrapper?.matches(LINK_SELECTOR) && /^\p{Ll}+$/u.test(text);
  if (action || isLinkRow(nodes) || isJoint(nodes, wrapper, text))
    return "name";
  return undefined;
}

function linksIn(nodes: Node[]) {
  let count = 0;
  let linked = 0;
  let all = 0;
  const letters = (node: Node) =>
    originalContent(node).match(/\p{L}/gu)?.length ?? 0;
  for (const node of nodes) {
    all += letters(node);
    if (node.nodeType !== 1) continue;
    const element = node as Element;
    const links = element.matches(LINK_SELECTOR)
      ? [element]
      : [...element.querySelectorAll(LINK_SELECTOR)];
    count += links.length;
    for (const link of links) linked += letters(link);
  }
  return { count, mostly: all > 0 && linked * 2 >= all };
}

const CITATION_SELECTOR = "address, cite, [rel~=author], [itemprop~=author]";
const DATE_ROW_MAX_WORDS = 12;
const RUNNING_TEXT_SELECTOR = "p, blockquote";
const DATE_ROW_DEPTH = 3;

function inDateRow(parent: Element, text: string) {
  if (isTextBlock(parent) || wordCount(text) > DATE_ROW_MAX_WORDS) return false;
  let row: Element | null = parent;
  for (let depth = 0; row && depth < DATE_ROW_DEPTH; depth++) {
    if (row.matches(RUNNING_TEXT_SELECTOR)) return false;
    if (row.querySelector(RUNNING_TEXT_SELECTOR)) return false;
    if (row.querySelector("time, [datetime]")) return true;
    row = row.parentElement;
  }
  return false;
}

const PICTURE_LABEL_DEPTH = 2;

function afterPicture(first: Node, element: Element, text: string) {
  if (wordCount(text) > DATE_ROW_MAX_WORDS) return false;
  if (isPicture(siblingOf(first, "previousSibling"))) return true;
  let current: Element | null = element;
  for (let depth = 0; current && depth < PICTURE_LABEL_DEPTH; depth++) {
    const previous = siblingOf(current, "previousSibling");
    if (previous) return isPicture(previous);
    current = current.parentElement;
  }
  return false;
}

function isPicture(node: Node | null) {
  if (node?.nodeType !== 1) return false;
  const element = node as Element;
  if (hasTag(element, MEDIA_TAGS)) return true;
  return (
    !/\p{L}/u.test(originalContent(element)) &&
    !!element.querySelector([...MEDIA_TAGS].join(","))
  );
}

const JOINT_MAX_LETTERS = 3;

const isJointText = (text: string) =>
  wordCount(text) === 1 && text.length <= JOINT_MAX_LETTERS;

const linked = (node: Node | null) =>
  node?.nodeType === 1 &&
  ((node as Element).matches(LINK_SELECTOR) ||
    !!(node as Element).querySelector(LINK_SELECTOR));

function isJoint(nodes: Node[], wrapper: Element | undefined, text: string) {
  if (!isJointText(text)) return false;
  const first = wrapper ?? nodes[0];
  const last = wrapper ?? nodes[nodes.length - 1];
  return (
    linked(siblingOf(first, "previousSibling")) &&
    linked(siblingOf(last, "nextSibling"))
  );
}

function inLinkList(element: Element) {
  let current: Element | null = element;
  for (let depth = 0; current && depth < PICTURE_LABEL_DEPTH; depth++) {
    for (const side of ["previousSibling", "nextSibling"] as const) {
      const next = siblingOf(current, side);
      const text =
        next?.nodeType === 3 ? compact(originalText(next as Text)) : "";
      if (
        text &&
        (!/[\p{L}\d]/u.test(text) || isJointText(text)) &&
        linked(siblingOf(next!, side))
      )
        return true;
    }
    if (
      siblingOf(current, "previousSibling") ||
      siblingOf(current, "nextSibling")
    )
      return false;
    current = current.parentElement;
  }
  return false;
}

function siblingOf(node: Node, side: "previousSibling" | "nextSibling") {
  let sibling = node[side];
  while (sibling?.nodeType === 3 && !originalText(sibling as Text).trim())
    sibling = sibling[side];
  return sibling;
}

const LINK_LABEL_WORDS = 4;

function isLinkRow(nodes: Node[]) {
  let links = 0;
  for (const node of nodes) {
    if (node.nodeType === 3) {
      if (/[\p{L}\d]/u.test(originalText(node as Text))) return false;
      continue;
    }
    if (node.nodeType !== 1) continue;
    const element = node as Element;
    if (isDecorative(element)) continue;
    const link = element.matches(LINK_SELECTOR)
      ? element
      : element.querySelector(LINK_SELECTOR);
    const text = originalContent(element).trim();
    if (!link || originalContent(link).trim() !== text) return false;
    if (wordCount(text) > LINK_LABEL_WORDS) return false;
    links++;
  }
  return links > 1;
}
