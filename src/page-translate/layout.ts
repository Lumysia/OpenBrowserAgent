import type { Paragraph } from "./blocks";
import { ARTICLE_SELECTOR, controlOf, isTextBlock } from "./chrome";
import { isOwn } from "./dom-rules";
import {
  clampOf,
  copiedText,
  hasMarkRoom,
  isContent,
  startAligned,
  type LookDetails,
} from "./look";
import { originalText } from "./originals";
import { separates, spaceStyle, spacingAfter } from "./spacing";
import {
  boxOf,
  clipsOverflow,
  hasBackground,
  HIDDEN_BOX_PX,
  isHorizontalFlex,
  isRow,
  isVisuallyHidden,
  lineHeightOf,
} from "./styles";

export type Form = "block" | "inline" | "tooltip" | "hidden" | "skip";

export type Placement = {
  form: Form;
  host?: Element;
  area?: Element;
  clip?: Element;
  row?: Element;
  kind?: string;
  height?: number;
  overhang?: number;
  look?: LookDetails;
};

const CLOSE_DEPTH = 3;
const CLOSE_SLACK_PX = 8;
const AREA_DEPTH = 6;

const rank: Record<Form, number> = {
  block: 0,
  inline: 1,
  tooltip: 2,
  hidden: 3,
  skip: 4,
};
export const tighter = (a: Form, b: Form) => (rank[b] > rank[a] ? b : a);

type Limits = {
  cut?: Element;
  boxed?: Element;
  placed: boolean;
  nowrap: boolean;
  clips: boolean;
};

function limitsOf(start: Element, view: Window): Limits {
  const limits: Limits = { placed: false, nowrap: false, clips: false };
  const height = start.getBoundingClientRect().height;
  for (
    let element: Element | null = start, depth = 0;
    element && depth < CLOSE_DEPTH && element !== start.ownerDocument.body;
    element = element.parentElement, depth++
  ) {
    if (
      depth &&
      element.getBoundingClientRect().height > height + CLOSE_SLACK_PX
    )
      break;
    const style = view.getComputedStyle(element);
    if (clampOf(style)) limits.cut = element;
    if (style.maxHeight !== "none") limits.boxed = element;
    if (/absolute|fixed/.test(style.position)) limits.placed = true;
    if (/^(nowrap|pre)$/.test(style.whiteSpace)) limits.nowrap = true;
    if (clipsOverflow(style)) limits.clips = true;
  }
  return limits;
}

export function choosePlacement(
  paragraph: Paragraph,
  compact: WeakSet<Element>,
  translateMenus: boolean,
): Placement | undefined {
  const block = boxOf(paragraph.parent);
  if (!block.getClientRects().length) return undefined;
  const view = block.ownerDocument.defaultView!;
  if (controlOf(paragraph.parent) || isDrawnControl(paragraph, view))
    return { form: translateMenus ? "tooltip" : "skip" };
  if (!translateMenus && !paragraph.content && isOverlay(block, view))
    return { form: "skip" };
  const box = nodesBox(paragraph);
  if (box.width < HIDDEN_BOX_PX || box.height < HIDDEN_BOX_PX)
    return { form: "hidden" };
  let form: Form = paragraph.inline ? "inline" : "block";
  const own = limitsOf(block, view);
  let anchor = paragraph.wrapper;
  let clamp: LookDetails["clamp"];
  if (own.cut) {
    const style = view.getComputedStyle(own.cut);
    clamp = clampOf(style);
    if (isContent(paragraph.source.plain, clamp, block))
      anchor = anchor?.contains(own.cut) ? anchor : own.cut;
    else form = "tooltip";
  }
  if (own.placed || (own.boxed && !anchor?.contains(own.boxed)))
    form = tighter(form, "tooltip");
  const host = anchor?.parentElement ? boxOf(anchor.parentElement) : block;
  const hostStyle = view.getComputedStyle(host);
  const limits = anchor ? limitsOf(host, view) : own;
  if (anchor && (limits.cut || limits.boxed || limits.placed))
    form = tighter(form, "tooltip");
  if (limits.nowrap)
    form = tighter(form, limits.clips && !anchor ? "tooltip" : "inline");
  else if (!anchor && limits.clips && !isTextBlock(block))
    form = tighter(form, "inline");
  const wrap = wrapsAlone(paragraph, host, hostStyle, anchor);
  if (!wrap) form = tighter(form, ownForm(host, hostStyle));
  const parent = host.parentElement;
  const inRow =
    !!parent &&
    parent.childElementCount > 1 &&
    isRow(view.getComputedStyle(parent));
  if (inRow) form = tighter(form, "inline");
  const last =
    anchor ??
    paragraph.nodes.findLast(
      (node) =>
        node.nodeType === 3 || (node as Element).getClientRects().length,
    ) ??
    paragraph.nodes[paragraph.nodes.length - 1];
  if (
    form === "inline" &&
    last.nodeType === 1 &&
    !/^(inline|contents)/.test(view.getComputedStyle(last as Element).display)
  )
    form = anchor ? "block" : "tooltip";
  const rtl = hostStyle.direction === "rtl";
  const shownClamp = anchor && clamp ? clamp : undefined;
  const placement: Placement = {
    form,
    host,
    height: host.getBoundingClientRect().height,
    overhang: Math.max(0, host.scrollHeight - host.clientHeight),
    row: isRow(hostStyle) ? host : inRow ? parent! : undefined,
    kind: kindOf(paragraph, host),
    look: {
      anchor,
      wrap: wrap ? host : undefined,
      css: anchor
        ? copiedText(view.getComputedStyle(block), hostStyle)
        : undefined,
      spacing:
        form === "block"
          ? spaceStyle(
              anchor
                ? spacingAfter(
                    anchor,
                    view.getComputedStyle(anchor),
                    box.bottom,
                  )
                : 0,
              shownClamp !== "ellipsis" && separatesAfter(paragraph, anchor),
            )
          : undefined,
      clamp: shownClamp,
      link: anchor ? linkOf(block, anchor) : undefined,
      item: /flex|grid/.test(hostStyle.display),
      mark:
        startAligned(hostStyle) &&
        hasMarkRoom(host, rtl ? box.right : box.left, hostStyle, view),
    },
    ...areaOf(host, view),
  };
  placement.kind = `${groupId(placement.area ?? parent ?? host)}:${placement.kind}`;
  if (placement.area && compact.has(placement.area))
    placement.form = tighter(placement.form, "tooltip");
  return placement;
}

function separatesAfter(paragraph: Paragraph, anchor?: Element) {
  if (anchor?.parentElement)
    return separates(anchor.parentElement, anchor.nextSibling);
  const last = paragraph.nodes[paragraph.nodes.length - 1];
  return separates(paragraph.parent, paragraph.whole ? null : last.nextSibling);
}

const OVERLAY_MAX_SHARE = 0.5;

function isOverlay(block: Element, view: Window) {
  const body = block.ownerDocument.body;
  for (
    let element: Element | null = block;
    element && element !== body;
    element = element.parentElement
  ) {
    if (element.matches(ARTICLE_SELECTOR)) return false;
    if (view.getComputedStyle(element).position !== "fixed") continue;
    const box = element.getBoundingClientRect();
    if (
      box.width * box.height >=
      view.innerWidth * view.innerHeight * OVERLAY_MAX_SHARE
    )
      return false;
    const article = block.ownerDocument.querySelector(ARTICLE_SELECTOR);
    return !article || overlaps(box, article.getBoundingClientRect());
  }
  return false;
}

const overlaps = (a: DOMRect, b: DOMRect) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

function linkOf(block: Element, anchor: Element) {
  const link = block.closest("a[href]");
  return link && anchor.contains(link) ? link : undefined;
}

function wrapsAlone(
  paragraph: Paragraph,
  host: Element,
  style: CSSStyleDeclaration,
  anchor: Element | undefined,
) {
  if (!isHorizontalFlex(style)) return false;
  const source = new Set<Node>(anchor ? [anchor] : paragraph.nodes);
  const items = Array.from(host.childNodes).filter(
    (node) =>
      (node.nodeType === 1 && !isOwn(node)) ||
      (node.nodeType === 3 && originalText(node as Text).trim()),
  );
  const hasText = (node: Node) => !!node.textContent?.trim();
  return (
    source.has(items[0]) &&
    hasText(items[0]) &&
    items.every((node) => source.has(node) || !hasText(node))
  );
}

const groups = new WeakMap<Element, number>();
let nextGroup = 1;

function groupId(element: Element) {
  let id = groups.get(element);
  if (!id) groups.set(element, (id = nextGroup++));
  return id;
}

function kindOf(paragraph: Paragraph, host: Element) {
  const name = (element: Element | null) =>
    element
      ? `${element.tagName}[${element.getAttribute("role") || ""}].${[...element.classList].sort().join(".")}`
      : "";
  const outer = host === paragraph.parent ? host.parentElement : host;
  return `${name(outer)}>${name(paragraph.parent)}${paragraph.whole ? "" : "~"}`;
}

function ownForm(host: Element, style: CSSStyleDeclaration): Form {
  if (/grid/.test(style.display)) return "tooltip";
  if (host.tagName.toUpperCase() === "TH") return "inline";
  if (/^inline/.test(style.display)) return "inline";
  if (isHorizontalFlex(style)) return "inline";
  return "block";
}

const CONTROL_MAX_LINES = 3;

function isDrawnControl(paragraph: Paragraph, view: Window) {
  const link = paragraph.parent.closest("a[href]");
  if (!link || paragraph.content) return false;
  const style = view.getComputedStyle(link);
  const painted =
    hasBackground(style) ||
    (parseFloat(style.borderTopWidth) > 0 &&
      style.borderTopStyle !== "none" &&
      parseFloat(style.borderBottomWidth) > 0);
  if (!painted) return false;
  const box = link.getBoundingClientRect();
  if (box.height > lineHeightOf(style) * CONTROL_MAX_LINES) return false;
  return sizedToText(link, box, style);
}

function sizedToText(
  element: Element,
  box: DOMRect,
  style: CSSStyleDeclaration,
) {
  const range = element.ownerDocument.createRange();
  range.selectNodeContents(element);
  const text = range.getBoundingClientRect().width;
  const inner = [
    "padding-left",
    "padding-right",
    "border-left-width",
    "border-right-width",
  ].reduce(
    (width, side) => width - (parseFloat(style.getPropertyValue(side)) || 0),
    box.width,
  );
  return inner <= text + CLOSE_SLACK_PX;
}

function areaOf(start: Element, view: Window) {
  let area: Element | undefined;
  let clip: Element | undefined;
  const body = start.ownerDocument.body;
  for (
    let element: Element | null = start, depth = 0;
    element && element !== body && depth < AREA_DEPTH && !(area && clip);
    element = element.parentElement, depth++
  ) {
    const style = view.getComputedStyle(element);
    if (
      !area &&
      /table|flex|grid/.test(style.display) &&
      !/table-/.test(style.display)
    )
      area = element;
    if (!clip && clipsOverflow(style)) clip = element;
  }
  return { area, clip };
}

function nodesBox(paragraph: Paragraph) {
  let width = 0;
  let height = 0;
  let left = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  const range = paragraph.parent.ownerDocument.createRange();
  for (const token of paragraph.source.tokens) {
    if (token.type !== "text" || !originalText(token.node).trim()) continue;
    if (insideTinyBox(token.node, paragraph.parent)) continue;
    range.selectNodeContents(token.node);
    const box = range.getBoundingClientRect();
    width = Math.max(width, box.width);
    height = Math.max(height, box.height);
    if (box.width) {
      left = Math.min(left, box.left);
      right = Math.max(right, box.right);
      bottom = Math.max(bottom, box.bottom);
    }
  }
  return { width, height, left, right, bottom };
}

function insideTinyBox(node: Text, block: Element) {
  for (
    let element = node.parentElement;
    element && element !== block.parentElement;
    element = element.parentElement
  ) {
    if (!element.getClientRects().length) continue;
    if (isVisuallyHidden(element)) return true;
  }
  return false;
}
