import { HEADING_SELECTOR, hasTag } from "../shared/dom-vocabulary";
import { compact, readsAsSentence } from "../shared/text";
import { isDecorative, isOwn, isTextTag } from "./dom-rules";
import { originalText } from "./originals";

export function isTextBlock(element: Element) {
  return isTextTag(element) || isContentControl(element);
}

const CHROME_TAGS: ReadonlySet<string> = new Set([
  "nav",
  "menu",
  "button",
  "search",
  "summary",
  "dialog",
]);
const CONTROL_ROLES = new Set([
  "button",
  "tab",
  "menuitem",
  "menuitemcheckbox",
  "menuitemradio",
  "option",
  "switch",
  "checkbox",
  "radio",
]);
const CHROME_ROLES = new Set([
  ...CONTROL_ROLES,
  "navigation",
  "banner",
  "contentinfo",
  "menu",
  "menubar",
  "listbox",
  "tablist",
  "toolbar",
  "search",
  "dialog",
  "alertdialog",
]);
export const CONTROL_SELECTOR = [
  "button",
  "summary",
  ...[...CONTROL_ROLES].map((role) => `[role=${role}]`),
].join(",");
const CONTROL_LIST_SELECTOR =
  "nav, menu, [role=navigation], [role=menu], [role=menubar], [role=tablist], [role=toolbar], [role=listbox]";
const LINK_SELECTOR = "a[href]";

export function isListLink(element: Element) {
  return (
    element.matches(LINK_SELECTOR) &&
    !!element.parentElement?.closest(CONTROL_LIST_SELECTOR)
  );
}

export function controlOf(element: Element) {
  let control = element.closest(CONTROL_SELECTOR);
  while (control && isContentControl(control))
    control = control.parentElement?.closest(CONTROL_SELECTOR) ?? null;
  if (control) return control;
  const link = element.closest(LINK_SELECTOR);
  return link && isListLink(link) && !isContentControl(link) ? link : null;
}

export function contentControlOf(element: Element) {
  const control = element.closest(`${CONTROL_SELECTOR}, ${LINK_SELECTOR}`);
  return control && isContentControl(control) ? control : null;
}

const TITLE_CONTROL_SELECTOR = "button, summary, [role=button]";

export function isContentControl(control: Element) {
  const link = isListLink(control);
  if (!link && !control.matches(CONTROL_SELECTOR)) return false;
  const popup = control.getAttribute("aria-haspopup");
  if (popup !== null && popup !== "false") return false;
  if (control.matches(TITLE_CONTROL_SELECTOR) && isDisclosureTitle(control))
    return true;
  const text = labelOf(control);
  return readsAsSentence(text) || (link && isHeadingEntry(control, text));
}

let headings: { document: Document; texts: Set<string> } | undefined;
const core = (text: string) =>
  text.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");

function isHeadingEntry(link: Element, text: string) {
  const document = link.ownerDocument;
  if (headings?.document !== document) {
    const texts = new Set<string>();
    for (const heading of document.querySelectorAll(HEADING_SELECTOR))
      if (!heading.closest(CONTROL_LIST_SELECTOR))
        texts.add(core(labelOf(heading)));
    headings = { document, texts };
    queueMicrotask(() => (headings = undefined));
  }
  const entry = core(text);
  return !!entry && headings.texts.has(entry);
}

const TITLE_DEPTH = 3;

function isDisclosureTitle(control: Element) {
  if (control.localName === "summary") return true;
  const text = labelOf(control);
  if (!text) return false;
  const heading = control.parentElement?.closest(HEADING_SELECTOR);
  if (heading && labelOf(heading) === text) return true;
  if (!control.hasAttribute("aria-expanded")) return false;
  let box = control;
  for (
    let depth = 1;
    depth < TITLE_DEPTH &&
    box.parentElement &&
    labelOf(box.parentElement) === text;
    depth++
  )
    box = box.parentElement;
  const ids = control.getAttribute("aria-controls")?.trim().split(/\s+/);
  const section = ids?.[0]
    ? control.ownerDocument.getElementById(ids[0])
    : box.nextElementSibling;
  if (!section || box.nextElementSibling !== section) return false;
  return (
    !isInterface(section) &&
    !section.querySelector(CONTROL_LIST_SELECTOR) &&
    !section.matches(CONTROL_LIST_SELECTOR)
  );
}

export function labelOf(element: Element) {
  let text = "";
  for (const child of element.childNodes)
    if (child.nodeType === 3) text += originalText(child as Text);
    else if (
      child.nodeType === 1 &&
      !isOwn(child) &&
      !isDecorative(child as Element)
    )
      text += labelOf(child as Element);
  return compact(text);
}

const MENU_ITEM_ROLES = new Set([
  "tab",
  "menuitem",
  "menuitemcheckbox",
  "menuitemradio",
  "option",
]);

export function isMenuItem(control: Element) {
  return (
    MENU_ITEM_ROLES.has(control.getAttribute("role") ?? "") ||
    isListLink(control)
  );
}

const PAGE_EDGE_TAGS: ReadonlySet<string> = new Set([
  "header",
  "footer",
  "aside",
]);
export const ARTICLE_SELECTOR = "main, article, [role=main], [role=article]";

function isInterface(element: Element) {
  const role = element.getAttribute("role");
  return hasTag(element, CHROME_TAGS) || (!!role && CHROME_ROLES.has(role));
}

export function isControl(element: Element) {
  return element.matches(CONTROL_SELECTOR) && !isContentControl(element);
}

export function isRegion(element: Element) {
  if (element.matches(CONTROL_SELECTOR)) return false;
  if (isInterface(element)) return true;
  if (element.getAttribute("aria-modal") === "true") return true;
  const role = element.getAttribute("role");
  return (
    (hasTag(element, PAGE_EDGE_TAGS) || role === "complementary") &&
    !element.parentElement?.closest(ARTICLE_SELECTOR)
  );
}

export function isChrome(element: Element) {
  return isControl(element) || isRegion(element);
}

export function isInsideChrome(element: Element) {
  for (let current: Element | null = element; current;) {
    if (isChrome(current)) return true;
    current =
      current.parentElement ??
      ((current.parentNode as ShadowRoot | null)?.host || null);
  }
  return false;
}
