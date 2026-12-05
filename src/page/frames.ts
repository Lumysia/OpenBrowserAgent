import type { FrameSlot } from "../shared/snapshot-lines";
import { coverLabel, reaches, topAt } from "./hit-point";
import { refFor } from "./refs";
import { reveal } from "./step-result";

type FrameElement = HTMLIFrameElement | HTMLFrameElement;
type Point = { x: number; y: number };

const FRAME_TAGS = new Set(["iframe", "frame"]);

export function isFrameElement(element: Element): element is FrameElement {
  return FRAME_TAGS.has(element.localName);
}

function frameUrl(element: FrameElement) {
  if (element.hasAttribute("srcdoc")) return "about:srcdoc";
  return element.src || "about:blank";
}

export function frameSlot(element: FrameElement): FrameSlot {
  const view = element.contentWindow;
  let index = -1;
  for (let i = 0; view && i < window.length; i++)
    if (window[i] === view) {
      index = i;
      break;
    }
  return { index, url: frameUrl(element) };
}

export function ownFrameIndex() {
  if (window === window.top) return -1;
  try {
    for (let i = 0; i < parent.length; i++) if (parent[i] === window) return i;
  } catch {
    return -1;
  }
  return -1;
}

function frameElements(root: Document | ShadowRoot): FrameElement[] {
  const found: FrameElement[] = [];
  for (const element of root.querySelectorAll("*")) {
    if (isFrameElement(element)) found.push(element);
    if (element.shadowRoot) found.push(...frameElements(element.shadowRoot));
  }
  return found;
}

function frameElementOf(slot: FrameSlot) {
  const elements = frameElements(document);
  const view = slot.index >= 0 ? window[slot.index] : undefined;
  if (view) return elements.find((element) => element.contentWindow === view);
  const unindexed = elements.filter(
    (element) => frameSlot(element).index < 0 && frameUrl(element) === slot.url,
  );
  return unindexed.length === 1 ? unindexed[0] : undefined;
}

function contentOrigin(element: FrameElement) {
  const rect = element.getBoundingClientRect();
  const style = getComputedStyle(element);
  const scale = element.offsetWidth ? rect.width / element.offsetWidth : 1;
  return {
    x: rect.left + (element.clientLeft + parseFloat(style.paddingLeft)) * scale,
    y: rect.top + (element.clientTop + parseFloat(style.paddingTop)) * scale,
    scale,
  };
}

const inView = ({ x, y }: Point) =>
  x >= 0 && y >= 0 && x <= innerWidth && y <= innerHeight;

export function framePoint(args: {
  slot: FrameSlot;
  x: number;
  y: number;
  force?: boolean;
  test?: boolean;
}): Point & { error?: string; note?: string } {
  const element = frameElementOf(args.slot);
  if (!element)
    return { x: NaN, y: NaN, error: "The frame is no longer on the page." };
  const place = () => {
    const origin = contentOrigin(element);
    return {
      x: origin.x + args.x * origin.scale,
      y: origin.y + args.y * origin.scale,
    };
  };
  let point = place();
  if (args.test === false) return point;
  if (!inView(point)) {
    reveal(element);
    point = place();
  }
  if (!inView(point))
    return {
      ...point,
      error: "The point is outside the visible part of its frame.",
    };
  const hit = topAt(point.x, point.y);
  if (!hit || reaches(hit, element)) return point;
  if (args.force)
    return { ...point, note: `frame covered by ${coverLabel(hit)}` };
  return {
    ...point,
    error: `Its frame is covered by ${coverLabel(hit)} [${refFor(hit)}]. Close or scroll the cover away first, or act on the cover if it is the real control.`,
  };
}

export function frameAt(x: number, y: number) {
  const hit = topAt(x, y);
  if (!hit || !isFrameElement(hit)) return null;
  const origin = contentOrigin(hit);
  return {
    slot: frameSlot(hit),
    x: (x - origin.x) / origin.scale,
    y: (y - origin.y) / origin.scale,
  };
}
