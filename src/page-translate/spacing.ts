import { isOwn } from "./dom-rules";
import { TRANSLATION_GAP, TRANSLATION_SPACE_AFTER } from "./render";
import { clipsOverflow, hasBackground, isBlockBox } from "./styles";

const SPACE_DEPTH = 8;

export function spaceStyle(moved: number, separated: boolean) {
  const after =
    separated && moved > 0
      ? `max(${moved}px, ${TRANSLATION_SPACE_AFTER})`
      : separated
        ? TRANSLATION_SPACE_AFTER
        : moved > 0
          ? `${moved}px`
          : "";
  return [
    moved > 0 && `margin-block-start: calc(${TRANSLATION_GAP} - ${moved}px)`,
    after && `margin-block-end: ${after}`,
  ]
    .filter(Boolean)
    .join("; ");
}

export function spacingAfter(
  anchor: Element,
  style: CSSStyleDeclaration,
  textBottom: number,
) {
  const inside =
    hasBackground(style) || parseFloat(style.borderBlockEndWidth) > 0
      ? 0
      : Math.max(0, anchor.getBoundingClientRect().bottom - textBottom);
  return Math.round(inside + (parseFloat(style.marginBlockEnd) || 0));
}

export function separates(parent: Element, next: Node | null) {
  const view = parent.ownerDocument.defaultView!;
  const body = parent.ownerDocument.body;
  let box: Element = parent;
  let following = next;
  for (let depth = 0; depth < SPACE_DEPTH; depth++) {
    const style = view.getComputedStyle(box);
    const contents = style.display === "contents";
    if (!contents && !flowsInBlocks(style)) return false;
    const after = firstShown(following, view);
    if (after) return after.nodeType === 1 && isBlockBox(after as Element);
    if (box === body || !box.parentElement) return false;
    if (!contents && !passesEnd(style)) return false;
    following = box.nextSibling;
    box = box.parentElement;
  }
  return false;
}

function flowsInBlocks(style: CSSStyleDeclaration) {
  return /^(block|list-item|flow-root|inline-block|table-cell)$/.test(
    style.display,
  );
}

function passesEnd(style: CSSStyleDeclaration) {
  return (
    /^(block|list-item)$/.test(style.display) &&
    !/absolute|fixed/.test(style.position) &&
    style.float === "none" &&
    !clipsOverflow(style) &&
    !parseFloat(style.paddingBlockEnd) &&
    !parseFloat(style.borderBlockEndWidth) &&
    !parseFloat(style.minHeight)
  );
}

function firstShown(node: Node | null, view: Window) {
  for (let current = node; current; current = current.nextSibling) {
    if (current.nodeType === 3) {
      if (current.textContent?.trim()) return current;
      continue;
    }
    if (current.nodeType !== 1 || isOwn(current) || current.nodeName === "BR")
      continue;
    const element = current as Element;
    if (!element.getClientRects().length) continue;
    if (/absolute|fixed/.test(view.getComputedStyle(element).position))
      continue;
    return element;
  }
  return null;
}
