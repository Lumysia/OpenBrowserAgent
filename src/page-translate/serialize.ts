import {
  atomTag,
  closeTag,
  hasMarkerSyntax,
  openTag,
  parsePlaceholders,
  tokenizePlaceholders,
  type PlaceholderTree,
} from "../shared/page-translate/placeholders";
import { compact } from "../shared/text";
import { isControl } from "./chrome";
import {
  isAtom,
  isCopiedInTranslation,
  isDecorative,
  isOwn,
  isPlainWrapper,
} from "./dom-rules";
import { originalContent, originalText } from "./originals";

export type Serialized = {
  text: string;
  plain: string;
  elements: Map<number, Element[]>;
  tokens: SourceToken[];
};

export type SourceToken =
  | { type: "text"; node: Text }
  | { type: "open" | "close" | "atom"; id: number };

const LETTER = /\p{L}/u;

export function serializeNodes(nodes: Node[]): Serialized {
  const elements = new Map<number, Element[]>();
  const tokens: SourceToken[] = [];
  let plain = "";
  let marked = "";
  const visit = (node: Node) => {
    if (node.nodeType === 3) {
      const value = originalText(node as Text);
      plain += value;
      marked += value;
      tokens.push({ type: "text", node: node as Text });
      return;
    }
    if (node.nodeType !== 1 || isOwn(node)) return;
    const element = node as Element;
    if (isDecorative(element)) return;
    const text = originalContent(element);
    if (isKept(element) || (text.trim() && !LETTER.test(text))) {
      const id = elements.size + 1;
      elements.set(id, [element]);
      marked += atomTag(id);
      tokens.push({ type: "atom", id });
      if (element.localName === "br") plain += " ";
      else if (!isKept(element)) plain += text;
      return;
    }
    if (!text.trim()) {
      if (text) {
        plain += " ";
        marked += " ";
      }
      return;
    }
    const chain = wrappers(element);
    if (!chain.length) {
      element.childNodes.forEach(visit);
      return;
    }
    const id = elements.size + 1;
    elements.set(id, chain);
    marked += openTag(id);
    tokens.push({ type: "open", id });
    innermost(element).childNodes.forEach(visit);
    marked += closeTag(id);
    tokens.push({ type: "close", id });
  };
  nodes.forEach(visit);
  plain = compact(plain);
  if (hasMarkerSyntax(plain))
    return {
      text: plain,
      plain,
      elements: new Map(),
      tokens: tokens.filter((token) => token.type === "text"),
    };
  return { text: tidyMarkers(compact(marked)), plain, elements, tokens };
}

const isKept = (element: Element) => isAtom(element) || isControl(element);

function wrappers(element: Element) {
  const chain: Element[] = [];
  for (let current: Element | undefined = element; current;) {
    if (!isPlainWrapper(current)) chain.push(current);
    const only = onlyChild(current);
    current =
      only && !isKept(only) && LETTER.test(originalContent(only))
        ? only
        : undefined;
  }
  return chain;
}

function innermost(element: Element) {
  let current = element;
  for (
    let only = onlyChild(current);
    only && !isKept(only) && LETTER.test(originalContent(only));
    only = onlyChild(current)
  )
    current = only;
  return current;
}

function onlyChild(element: Element) {
  let only: Element | undefined;
  for (const child of element.childNodes) {
    if (child.nodeType === 3 && !originalText(child as Text).trim()) continue;
    if (child.nodeType === 8) continue;
    if (child.nodeType !== 1 || only || isOwn(child)) return undefined;
    only = child as Element;
  }
  return only;
}

function looseTree(source: string, translation: string): PlaceholderTree {
  const atoms = new Set(
    tokenizePlaceholders(source).flatMap((token) =>
      token.type === "atom" ? [token.id] : [],
    ),
  );
  const tree: PlaceholderTree = [];
  for (const token of tokenizePlaceholders(translation))
    if (token.type === "text") tree.push(token);
    else if (token.type === "atom" && atoms.delete(token.id)) tree.push(token);
  return tree;
}

function tidyMarkers(text: string) {
  return text
    .replace(/(<b\d+>) /g, " $1")
    .replace(/ (<\/b\d+>)/g, "$1 ")
    .replace(/ {2,}/g, " ")
    .trim();
}

export function buildTranslation(
  document: Document,
  source: Serialized,
  translation: string,
): DocumentFragment {
  const fragment = document.createDocumentFragment();
  const tree =
    parsePlaceholders(source.text, translation) ??
    looseTree(source.text, translation);
  appendTree(document, fragment, tree, source.elements);
  return fragment;
}

function appendTree(
  document: Document,
  parent: Node,
  tree: PlaceholderTree,
  elements: Map<number, Element[]>,
) {
  for (const node of tree) {
    if (node.type === "text") {
      parent.appendChild(document.createTextNode(node.value));
      continue;
    }
    const chain = elements.get(node.id);
    if (!chain?.length) continue;
    if (node.type === "atom" && !isCopiedInTranslation(chain[0])) continue;
    const made = chain.map((original) =>
      copyOf(original, node.type === "atom"),
    );
    made.reduce((outer, inner) => (outer.appendChild(inner), inner));
    if (node.type === "element")
      appendTree(document, made[made.length - 1], node.children, elements);
    parent.appendChild(made[0]);
  }
}

function copyOf(original: Element, deep: boolean) {
  const copy = original.cloneNode(deep) as Element;
  withoutIds(copy);
  copies.set(copy, original);
  return copy;
}

function withoutIds(element: Element) {
  element.removeAttribute("id");
  element
    .querySelectorAll("[id]")
    .forEach((child) => child.removeAttribute("id"));
}

const copies = new WeakMap<Element, Element>();

export function originalOf(element: Element) {
  return copies.get(element);
}
