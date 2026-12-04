import { HEADING_SELECTOR } from "../shared/dom-vocabulary";
import { wordCount } from "../shared/text";
import { MARK_OFFSET_PX, type Look } from "./render";
import { clipsOverflow, hasBackground } from "./styles";

export type LookDetails = Omit<Look, "form">;

const TEXT_PROPERTIES = [
  "color",
  "font-family",
  "font-size",
  "font-style",
  "font-weight",
  "letter-spacing",
  "line-height",
  "text-transform",
] as const;

export function copiedText(
  source: CSSStyleDeclaration,
  host: CSSStyleDeclaration,
) {
  return TEXT_PROPERTIES.flatMap((name) => {
    const value = source.getPropertyValue(name);
    return value && value !== host.getPropertyValue(name)
      ? [`${name}: ${value}`]
      : [];
  }).join("; ");
}

export function clampOf(style: CSSStyleDeclaration): Look["clamp"] {
  const lines = parseInt(style.getPropertyValue("-webkit-line-clamp"), 10);
  if (lines > 0) return lines;
  if (style.textOverflow === "ellipsis") return "ellipsis";
  return undefined;
}

const CONTENT_MIN_WORDS = 4;

export function isContent(text: string, clamp: Look["clamp"], block: Element) {
  if (clamp !== "ellipsis") return true;
  if (block.closest(HEADING_SELECTOR)) return true;
  return wordCount(text) >= CONTENT_MIN_WORDS;
}

const MARK_ROOM_PX = 2 * MARK_OFFSET_PX;
const PAGE_WIDTH_SHARE = 0.9;

export function hasMarkRoom(
  host: Element,
  textStart: number,
  style: CSSStyleDeclaration,
  view: Window,
) {
  const rtl = style.direction === "rtl";
  const body = host.ownerDocument.body;
  let edge = rtl ? view.innerWidth : 0;
  const nearer = (x: number) =>
    (edge = rtl ? Math.min(edge, x) : Math.max(edge, x));
  for (
    let element: Element | null = host;
    element && element !== body.parentElement;
    element = element.parentElement
  ) {
    const current = element === host ? style : view.getComputedStyle(element);
    const box = element.getBoundingClientRect();
    const beside = besideStart(element, box, rtl);
    if (beside !== undefined) nearer(beside);
    if (!isDrawnBox(current, rtl)) continue;
    if (box.width < view.innerWidth * PAGE_WIDTH_SHARE) return false;
    nearer(
      rtl
        ? box.right - parseFloat(current.borderRightWidth)
        : box.left + parseFloat(current.borderLeftWidth),
    );
    break;
  }
  const room = rtl ? edge - textStart : textStart - edge;
  return room >= MARK_ROOM_PX;
}

function besideStart(element: Element, box: DOMRect, rtl: boolean) {
  for (
    let sibling = element.previousElementSibling;
    sibling;
    sibling = sibling.previousElementSibling
  ) {
    const other = sibling.getBoundingClientRect();
    if (!other.width || !other.height) continue;
    if (other.bottom <= box.top || other.top >= box.bottom) return undefined;
    if (rtl ? other.left >= box.right - 1 : other.right <= box.left + 1)
      return rtl ? other.left : other.right;
    return undefined;
  }
  return undefined;
}

function isDrawnBox(style: CSSStyleDeclaration, rtl: boolean) {
  const start = rtl ? style.borderRightWidth : style.borderLeftWidth;
  return (
    hasBackground(style) ||
    parseFloat(start) > 0 ||
    style.boxShadow !== "none" ||
    clipsOverflow(style)
  );
}

export function startAligned(style: CSSStyleDeclaration) {
  const align = style.textAlign;
  return (
    /^(start|justify)$/.test(align) ||
    align === (style.direction === "rtl" ? "right" : "left")
  );
}
