import { describe, failed, ok, reveal, type StepResult } from "./step-result";

const SCROLL_PAGE_SHARE = 0.8;
const SCROLLER_MIN_VIEWPORT_SHARE = 0.3;
const END_TOLERANCE_PX = 2;
const SCROLLABLE_OVERFLOW = new Set(["auto", "scroll", "overlay"]);

function canScroll(element: Element) {
  if (element.scrollHeight - element.clientHeight <= END_TOLERANCE_PX)
    return false;
  if (element === document.scrollingElement) {
    const root = getComputedStyle(document.documentElement).overflowY;
    const body = document.body ? getComputedStyle(document.body).overflowY : "";
    return root !== "hidden" && body !== "hidden";
  }
  return SCROLLABLE_OVERFLOW.has(getComputedStyle(element).overflowY);
}

function visibleArea(element: Element) {
  const rect = element.getBoundingClientRect();
  const width = Math.min(rect.right, innerWidth) - Math.max(rect.left, 0);
  const height = Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0);
  return width > 0 && height > 0 ? width * height : 0;
}

export function pageScroller(): Element {
  const root = document.scrollingElement || document.documentElement;
  if (canScroll(root)) return root;
  let best: { element: Element; area: number } | undefined;
  for (const element of document.querySelectorAll("body *")) {
    if (element.clientHeight < innerHeight * SCROLLER_MIN_VIEWPORT_SHARE)
      continue;
    if (!canScroll(element)) continue;
    const area = visibleArea(element);
    if (area > (best?.area ?? 0)) best = { element, area };
  }
  return best?.element || root;
}

function scrollerOf(element: Element): Element {
  for (let node: Element | null = element; node; node = node.parentElement)
    if (canScroll(node)) return node;
  return pageScroller();
}

function position(scroller: Element) {
  const isPage =
    scroller === document.scrollingElement ||
    scroller === document.documentElement;
  const top = Math.round(scroller.scrollTop);
  const height = scroller.scrollHeight;
  const atEnd = top + scroller.clientHeight >= height - END_TOLERANCE_PX;
  return `${isPage ? "page" : describe(scroller)} at y=${top} of ${height}px${top === 0 ? " (top)" : atEnd ? " (bottom)" : ""}`;
}

export function scroll(
  element: Element | undefined,
  requested?: string,
): StepResult {
  if (element && !requested) {
    reveal(element);
    return ok();
  }
  const direction = requested || "down";
  const scroller = element ? scrollerOf(element) : pageScroller();
  const before = scroller.scrollTop;
  const by = (sign: number) =>
    sign * Math.round(scroller.clientHeight * SCROLL_PAGE_SHARE);
  if (direction === "top") scroller.scrollTo({ top: 0, behavior: "instant" });
  else if (direction === "bottom")
    scroller.scrollTo({ top: scroller.scrollHeight, behavior: "instant" });
  else if (direction === "up")
    scroller.scrollBy({ top: by(-1), behavior: "instant" });
  else if (direction === "down")
    scroller.scrollBy({ top: by(1), behavior: "instant" });
  else
    return failed(
      `Unknown scroll direction "${direction}". Use up, down, top or bottom.`,
    );
  const moved = Math.round(scroller.scrollTop - before);
  return ok(
    moved
      ? `scrolled ${moved}px; ${position(scroller)}`
      : `did not move: ${position(scroller)}`,
  );
}
