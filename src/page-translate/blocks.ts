import {
  contentControlOf,
  isControl,
  isInsideChrome,
  isListLink,
  isRegion,
  isTextBlock,
} from "./chrome";
import {
  isDecorative,
  isHeading,
  isInline,
  isOwn,
  isSkipped,
} from "./dom-rules";
import { BLOCK_SELECTOR } from "../shared/dom-vocabulary";
import { compact, readsAsSentence } from "../shared/text";
import { labelsOf } from "./labels";
import { originalContent, originalText } from "./originals";
import { serializeNodes, type Serialized } from "./serialize";
import { isBlockBox, isCodeView, isVisuallyHidden } from "./styles";

export type Paragraph = {
  parent: Element;
  nodes: Node[];
  whole: boolean;
  inline: boolean;
  source: Serialized;
  wrapper?: Element;
  content: boolean;
};

const INLINE_MAX_CHARS = 24;

export type WalkOptions = {
  translateMenus?: boolean;
};

export function* walkParagraphs(
  root: Element | ShadowRoot,
  options: WalkOptions = {},
): Generator<Paragraph | undefined> {
  const host =
    root.nodeType === 1 ? (root as Element) : (root as ShadowRoot).host;
  let region = false;
  for (let current = parentOf(host); current; current = parentOf(current)) {
    if (isSkipped(current)) return;
    if (options.translateMenus) continue;
    if (isControl(current)) return;
    region ||= isRegion(current);
  }
  if (!options.translateMenus && isControl(host)) return;
  yield* walk(root, options, regionOf(host, region, options));
}

const parentOf = (element: Element) =>
  element.parentElement ??
  ((element.parentNode as ShadowRoot | null)?.host || null);

const regionOf = (element: Element, region: boolean, options: WalkOptions) =>
  !options.translateMenus && (region || isRegion(element));

function* walk(
  root: Element | ShadowRoot,
  options: WalkOptions,
  region: boolean,
): Generator<Paragraph | undefined> {
  if (root.nodeType === 1 && isSkipped(root as Element)) return;
  const parent =
    root.nodeType === 1 ? (root as Element) : (root as ShadowRoot).host;
  let run: Node[] = [];
  const flush = function* () {
    const { head, inner, tail } = splitControlEdges(run);
    run = [];
    for (const element of head) yield* walkControl(element);
    for (const part of splitBlockEdges(inner)) {
      const paragraph = makeParagraph(parent, root, part, region);
      if (paragraph) yield paragraph;
    }
    for (const element of tail) yield* walkControl(element);
  };
  const walkControl = function* (element: Element) {
    if (options.translateMenus) yield* walk(element, options, region);
  };
  for (const child of Array.from(root.childNodes)) {
    if (child.nodeType === 3) run.push(child);
    else if (child.nodeType !== 1) continue;
    else if (isOwn(child)) yield* flush();
    else {
      const element = child as Element;
      if (splitsLines(parent, element)) yield* flush();
      else if (isSkipped(element)) {
        if (isInline(element)) run.push(element);
        else yield* flush();
      } else if (isControl(element)) {
        if (element.querySelector(BLOCK_SELECTOR)) {
          yield* flush();
          yield* walkControl(element);
        } else run.push(element);
      } else if (isListLink(element) && !isTextBlock(parent)) {
        yield* flush();
        run.push(element);
        yield* flush();
      } else if (isInline(element) && !element.shadowRoot) run.push(element);
      else {
        yield* flush();
        yield* walk(element, options, regionOf(element, region, options));
      }
    }
  }
  yield* flush();
  if (root.nodeType === 1 && (root as Element).shadowRoot)
    yield* walk((root as Element).shadowRoot!, options, region);
  yield undefined;
}

function splitControlEdges(nodes: Node[]) {
  const isEdge = (node: Node) =>
    isBlank(node) || (node.nodeType === 1 && isControl(node as Element));
  let start = 0;
  let end = nodes.length;
  while (start < end && isEdge(nodes[start])) start++;
  while (end > start && isEdge(nodes[end - 1])) end--;
  const controls = (part: Node[]) =>
    part.filter(
      (node): node is Element =>
        node.nodeType === 1 && isControl(node as Element),
    );
  return {
    head: controls(nodes.slice(0, start)),
    inner: nodes.slice(start, end),
    tail: controls(nodes.slice(end)),
  };
}

function makeParagraph(
  parent: Element,
  root: Element | ShadowRoot,
  nodes: Node[],
  region: boolean,
  wrapper?: Element,
): Paragraph | undefined {
  if (!nodes.length) return undefined;
  const whole =
    root === parent &&
    Array.from(parent.childNodes).every(
      (node) =>
        nodes.includes(node) ||
        isOwn(node) ||
        (node.nodeType === 3 && !originalText(node as Text).trim()) ||
        node.nodeName === "BR" ||
        node.nodeType === 8,
    );
  const trimmed = withoutHiddenCopy(trimRun(nodes));
  const [lone] = trimmed;
  if (
    trimmed.length === 1 &&
    lone.nodeType === 1 &&
    !isSkipped(lone as Element) &&
    !(lone as Element).shadowRoot
  )
    return makeParagraph(
      lone as Element,
      lone as Element,
      Array.from(lone.childNodes),
      region,
      wrapper ?? (lone as Element),
    );
  const source = serializeNodes(trimmed);
  if (!isTranslatableText(source.plain)) return undefined;
  if (isCodeView(parent)) return undefined;
  const host = wrapper?.parentElement ?? parent;
  const heading = isHeading(parent) || isHeading(host);
  const labels = heading
    ? undefined
    : labelsOf(parent, trimmed, source.plain, wrapper);
  if (labels && (labels !== "name" || !isInsideChrome(parent)))
    return undefined;
  const content =
    heading ||
    !!contentControlOf(parent) ||
    (!labels && readsAsSentence(source.plain));
  if (region && !content) return undefined;
  return {
    parent,
    nodes: trimmed,
    whole,
    inline:
      whole && !isTextBlock(host) && source.plain.length <= INLINE_MAX_CHARS,
    source,
    wrapper,
    content,
  };
}

function splitsLines(parent: Element, element: Element) {
  return element.localName === "br" && !isTextBlock(parent);
}

const isBlank = (node: Node) =>
  node.nodeType === 3
    ? !originalText(node as Text).trim()
    : node.nodeType !== 1 ||
      (node as Element).localName === "br" ||
      isDecorative(node as Element);

function trimRun(nodes: Node[]) {
  let start = 0;
  let end = nodes.length;
  while (start < end && isBlank(nodes[start])) start++;
  while (end > start && isBlank(nodes[end - 1])) end--;
  return nodes.slice(start, end);
}

function splitBlockEdges(nodes: Node[]): Node[][] {
  const head: Node[][] = [];
  const tail: Node[][] = [];
  let start = 0;
  let end = nodes.length;
  const content = () =>
    nodes.slice(start, end).filter((node) => !isBlank(node));
  const isBlockElement = (node: Node) =>
    node.nodeType === 1 && isBlockBox(node as Element);
  for (let edge = content(); edge.length > 1; edge = content()) {
    const last = edge[edge.length - 1];
    if (!isBlockElement(last)) break;
    end = nodes.indexOf(last);
    tail.unshift([last]);
  }
  for (let edge = content(); edge.length > 1; edge = content()) {
    if (!isBlockElement(edge[0])) break;
    start = nodes.indexOf(edge[0]) + 1;
    head.push([edge[0]]);
  }
  return [...head, nodes.slice(start, end), ...tail];
}

function withoutHiddenCopy(nodes: Node[]) {
  if (nodes.length < 2) return nodes;
  const contents = nodes.map((node) => originalContent(node));
  const total = compact(contents.join("")).length;
  for (const [index, node] of nodes.entries()) {
    if (node.nodeType !== 1) continue;
    const copy = compact(contents[index]);
    if (!copy || Math.abs(copy.length * 2 - total) > 2) continue;
    const rest = compact(
      contents.filter((_, other) => other !== index).join(""),
    );
    if (copy === rest && isVisuallyHidden(node as Element))
      return nodes.filter((other) => other !== node);
  }
  return nodes;
}

function isTranslatableText(text: string) {
  const letters = text.match(/\p{L}/gu)?.length ?? 0;
  if (letters < 2) return false;
  if (/^\S+@\S+\.\S+$/.test(text)) return false;
  if (/^(https?:\/\/|www\.)\S+$/i.test(text)) return false;
  return true;
}
