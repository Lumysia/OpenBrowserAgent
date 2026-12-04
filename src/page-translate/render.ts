import { plainText } from "../shared/page-translate/placeholders";
import type { Paragraph } from "./blocks";
import { CONTROL_SELECTOR } from "./chrome";
import { TRANSLATION_ATTRIBUTE, TRANSLATION_TAG } from "./dom-rules";
import { buildTranslation, originalOf } from "./serialize";

export type ElementForm = "block" | "inline";

export type Look = {
  form: ElementForm;
  mark: boolean;
  anchor?: Element;
  wrap?: Element;
  css?: string;
  spacing?: string;
  clamp?: number | "ellipsis";
  link?: Element;
  item?: boolean;
};

export const TRANSLATION_GAP = "0.3em";
export const TRANSLATION_SPACE_AFTER = "0.7em";
const MARK_WIDTH_PX = 2;
const MARK_GAP_PX = 8;
export const MARK_OFFSET_PX = MARK_WIDTH_PX + MARK_GAP_PX;

const PENDING = "data-oba-pending";
const INLINE = "data-oba-inline";
const MARK = "data-oba-mark";
const CLAMP = "data-oba-clamp";
const LINK = "data-oba-link";
const ITEM = "data-oba-item";
const WRAP = "data-oba-wrap";

const CSS = `
${TRANSLATION_TAG}[${TRANSLATION_ATTRIBUTE}] {
  display: block;
  margin: ${TRANSLATION_GAP} 0 0;
  padding: 0;
  border: 0;
  font: inherit;
  color: inherit;
  text-align: inherit;
  text-indent: 0;
  white-space: normal;
  overflow-wrap: break-word;
  user-select: text;
}
${TRANSLATION_TAG}[${MARK}]:not([${INLINE}]) {
  margin-inline-start: -${MARK_OFFSET_PX}px;
  padding-inline-start: ${MARK_GAP_PX}px;
  border-inline-start: ${MARK_WIDTH_PX}px solid color-mix(in srgb, currentColor 24%, transparent);
}
${TRANSLATION_TAG}[${CLAMP}]:not([${INLINE}]) {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
${TRANSLATION_TAG}[${CLAMP}="ellipsis"]:not([${INLINE}]) {
  display: block;
  white-space: nowrap;
  text-overflow: ellipsis;
}
${TRANSLATION_TAG}[${LINK}] { cursor: pointer; }
[${WRAP}] { flex-wrap: wrap !important; }
[${WRAP}] > ${TRANSLATION_TAG}[${TRANSLATION_ATTRIBUTE}]:not([${INLINE}]) {
  flex: 0 0 100%;
}
${TRANSLATION_TAG}[${INLINE}] {
  display: inline;
  margin: 0;
  padding: 0;
  border: 0;
  white-space: inherit;
}
/* A space before it: the line may break there, so a table column or a row
   gets no wider than its longest word. */
${TRANSLATION_TAG}[${INLINE}]::before { content: " "; }
${TRANSLATION_TAG}[${INLINE}][${ITEM}] { margin-inline-start: 0.4em; }
${TRANSLATION_TAG}[${PENDING}] { opacity: 0.6; }
${TRANSLATION_TAG}[${PENDING}]:empty::after {
  content: "";
  display: inline-block;
  width: 0.7em;
  height: 0.7em;
  border: 0.12em solid currentColor;
  border-inline-end-color: transparent;
  border-radius: 50%;
  vertical-align: -0.05em;
  animation: oba-translation-spin 0.8s linear infinite;
}
@keyframes oba-translation-spin { to { transform: rotate(1turn); } }
@media (prefers-reduced-motion: reduce) {
  ${TRANSLATION_TAG}[${PENDING}]:empty::after { animation: none; opacity: 0.5; }
}
`;

const styled = new Set<Element>();

function ensureStyle(node: Node) {
  const root = node.getRootNode() as Document | ShadowRoot;
  const owner =
    root.nodeType === 9
      ? (root as Document).head || (root as Document).documentElement
      : (root as ShadowRoot);
  if (!owner) return;
  for (const existing of styled) if (existing.parentNode === owner) return;
  const style = (node.ownerDocument || document).createElement("style");
  style.setAttribute(TRANSLATION_ATTRIBUTE, "");
  style.textContent = CSS;
  owner.appendChild(style);
  styled.add(style);
}

function createElement(paragraph: Paragraph, language: string) {
  const document = paragraph.parent.ownerDocument;
  const element = document.createElement(TRANSLATION_TAG);
  element.setAttribute(TRANSLATION_ATTRIBUTE, "");
  element.setAttribute("translate", "no");
  element.className = "notranslate";
  element.lang = language;
  element.addEventListener("click", followCopy);
  return element;
}

function prepare(
  paragraph: Paragraph,
  language: string,
  look: Look,
  current?: HTMLElement,
) {
  const element = current ?? createElement(paragraph, language);
  const block = look.form === "block";
  element.toggleAttribute(INLINE, !block);
  element.toggleAttribute(MARK, block && look.mark);
  element.toggleAttribute(ITEM, !block && !!look.item);
  element.style.cssText = [look.css, block && look.spacing]
    .filter(Boolean)
    .join("; ");
  if (block && look.clamp !== undefined) {
    element.setAttribute(CLAMP, look.clamp === "ellipsis" ? "ellipsis" : "");
    if (look.clamp !== "ellipsis")
      element.style.setProperty("-webkit-line-clamp", String(look.clamp));
  } else element.removeAttribute(CLAMP);
  if (look.link) links.set(element, look.link);
  else links.delete(element);
  element.toggleAttribute(LINK, !!look.link);
  if (
    !element.isConnected ||
    (look.anchor && element.previousSibling !== look.anchor)
  )
    place(paragraph, element, look);
  setWrap(element, block ? look.wrap : undefined);
  return element;
}

function place(paragraph: Paragraph, element: HTMLElement, look: Look) {
  ensureStyle(paragraph.parent);
  if (look.anchor) look.anchor.after(element);
  else if (paragraph.whole) paragraph.parent.appendChild(element);
  else {
    const last = paragraph.nodes[paragraph.nodes.length - 1];
    const end = look.form === "block" ? lineBreakAfter(last) : undefined;
    const before = end ?? last;
    before.parentNode?.insertBefore(element, before.nextSibling);
  }
}

const UNSHOWN_TAGS = new Set(["LINK", "META", "STYLE", "SCRIPT", "TEMPLATE"]);

function lineBreakAfter(node: Node) {
  let next = node.nextSibling;
  while (
    next &&
    (next.nodeType === 3
      ? !next.textContent?.trim()
      : next.nodeType !== 1 || UNSHOWN_TAGS.has(next.nodeName))
  )
    next = next.nextSibling;
  return next?.nodeName === "BR" ? next : undefined;
}

const wrapped = new WeakMap<Element, Element>();

function setWrap(element: Element, row?: Element) {
  const current = wrapped.get(element);
  if (current === row) return;
  current?.removeAttribute(WRAP);
  wrapped.delete(element);
  if (!row) return;
  row.setAttribute(WRAP, "");
  wrapped.set(element, row);
}

const links = new WeakMap<Element, Element>();

export function showPending(
  paragraph: Paragraph,
  language: string,
  look: Look,
  current?: HTMLElement,
) {
  const element = prepare(paragraph, language, look, current);
  element.setAttribute(PENDING, "");
  return element;
}

export function showPartial(
  paragraph: Paragraph,
  language: string,
  look: Look,
  text: string,
  current?: HTMLElement,
) {
  const element = showPending(paragraph, language, look, current);
  element.textContent = text;
  element.removeAttribute("title");
  return element;
}

export function showTranslation(
  paragraph: Paragraph,
  language: string,
  look: Look,
  translation: string,
  current?: HTMLElement,
) {
  const element = prepare(paragraph, language, look, current);
  element.removeAttribute(PENDING);
  element.replaceChildren(
    buildTranslation(
      paragraph.parent.ownerDocument,
      paragraph.source,
      translation,
    ),
  );
  if (element.hasAttribute(CLAMP)) element.title = plainText(translation);
  else element.removeAttribute("title");
  return element;
}

export function removeTranslation(element?: HTMLElement) {
  if (!element) return;
  setWrap(element);
  element.remove();
}

type Titled = {
  previous: string | null;
  texts: Map<Tooltip, string>;
  title: string;
};
const titled = new WeakMap<Element, Titled>();

export type Tooltip = { element: Element };

function writeTitle(element: Element, entry: Titled) {
  const title = [...entry.texts.values(), entry.previous]
    .filter((text) => text)
    .join("\n");
  entry.title = title;
  element.setAttribute("title", title);
}

export function showTooltip(
  paragraph: Paragraph,
  translation: string,
  current?: Tooltip,
): Tooltip {
  const element = paragraph.parent;
  const text = plainText(translation);
  let entry = titled.get(element);
  if (entry && element.getAttribute("title") !== entry.title) entry = undefined;
  if (!entry) {
    entry = {
      previous: element.getAttribute("title"),
      texts: new Map(),
      title: "",
    };
    titled.set(element, entry);
  }
  const tooltip = current?.element === element ? current : { element };
  entry.texts.set(tooltip, text);
  writeTitle(element, entry);
  return tooltip;
}

export function removeTooltip(tooltip?: Tooltip) {
  if (!tooltip) return;
  const { element } = tooltip;
  const entry = titled.get(element);
  if (!entry?.texts.delete(tooltip)) return;
  if (element.getAttribute("title") !== entry.title) {
    titled.delete(element);
    return;
  }
  if (entry.texts.size) return writeTitle(element, entry);
  titled.delete(element);
  if (entry.previous === null) element.removeAttribute("title");
  else element.setAttribute("title", entry.previous);
}

export function removeAll(document: Document) {
  for (const style of styled) style.remove();
  styled.clear();
  document
    .querySelectorAll(`[${WRAP}]`)
    .forEach((row) => row.removeAttribute(WRAP));
  document
    .querySelectorAll(`[${TRANSLATION_ATTRIBUTE}]`)
    .forEach((element) => element.remove());
}

function followCopy(event: MouseEvent) {
  if (event.defaultPrevented || event.button !== 0) return;
  const target = event.target as Element | null;
  const copy = target?.closest?.(`a, ${CONTROL_SELECTOR}`);
  const modified =
    event.ctrlKey || event.metaKey || event.shiftKey || event.altKey;
  if (modified && (!copy || copy.localName === "a")) return;
  const original =
    (copy && originalOf(copy)) || links.get(event.currentTarget as Element);
  if (!original?.isConnected) return;
  event.preventDefault();
  (original as HTMLElement).click();
}
