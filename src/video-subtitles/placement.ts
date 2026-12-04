export type Box = { left: number; top: number; right: number; bottom: number };

export type Clip = { box: Box; x: boolean; y: boolean };

export const SUBTITLE_SIZE = { share: 0.03, min: 12, max: 28 } as const;
const BOTTOM_SHARE = 0.1;

export function visibleBox(video: Box, clips: Clip[], viewport?: Box) {
  let box = viewport ? intersect(video, viewport, true, true) : video;
  for (const clip of clips) box = intersect(box, clip.box, clip.x, clip.y);
  return box.right > box.left && box.bottom > box.top ? box : undefined;
}

function intersect(a: Box, b: Box, x: boolean, y: boolean): Box {
  return {
    left: x ? Math.max(a.left, b.left) : a.left,
    right: x ? Math.min(a.right, b.right) : a.right,
    top: y ? Math.max(a.top, b.top) : a.top,
    bottom: y ? Math.min(a.bottom, b.bottom) : a.bottom,
  };
}

export function layerPlacement(
  visible: Box,
  origin: { left: number; top: number },
) {
  const height = visible.bottom - visible.top;
  return {
    left: visible.left - origin.left,
    width: visible.right - visible.left,
    bottom: visible.bottom - height * BOTTOM_SHARE - origin.top,
    size: Math.min(
      SUBTITLE_SIZE.max,
      Math.max(SUBTITLE_SIZE.min, height * SUBTITLE_SIZE.share),
    ),
  };
}

export type ClippingAncestor = { element: Element; x: boolean; y: boolean };

export function clippingAncestors(element: Element) {
  const clips: ClippingAncestor[] = [];
  let position = getComputedStyle(element).position;
  for (
    let node = parentOf(element);
    node && node !== document.documentElement;
    node = parentOf(node)
  ) {
    const style = getComputedStyle(node);
    if (!containsAs(position, style)) continue;
    const x = style.overflowX !== "visible";
    const y = style.overflowY !== "visible";
    if (x || y) clips.push({ element: node, x, y });
    if (node === document.fullscreenElement) break;
    position = style.position;
  }
  return clips;
}

function containsAs(position: string, style: CSSStyleDeclaration) {
  const transformed = style.transform !== "none";
  if (position === "fixed") return transformed;
  if (position === "absolute")
    return style.position !== "static" || transformed;
  return true;
}

const NO_CHILD_BOXES = new Set([
  "AUDIO",
  "CANVAS",
  "EMBED",
  "IFRAME",
  "IMG",
  "OBJECT",
  "PICTURE",
  "SELECT",
  "TEXTAREA",
  "VIDEO",
]);

export function layerParent(video: Element): Node | undefined {
  const parent = video.parentNode;
  if (!parent) return undefined;
  const { position } = getComputedStyle(video);
  if (position === "fixed" || position === "sticky") return undefined;
  if (
    !(parent instanceof ShadowRoot) &&
    (!(parent instanceof HTMLElement) || NO_CHILD_BOXES.has(parent.tagName))
  )
    return undefined;
  const first = parent instanceof ShadowRoot ? parent.host : parent;
  for (
    let node: Element | null = first;
    node && node !== document.documentElement;
    node = parentOf(node)
  ) {
    const style = getComputedStyle(node);
    if (containsAs("absolute", style)) return parent;
    if (
      /auto|scroll/.test(style.overflowX + style.overflowY) &&
      !scrollsViewport(node)
    )
      return undefined;
  }
  return parent;
}

function scrollsViewport(element: Element) {
  return (
    element === document.body &&
    getComputedStyle(document.documentElement).overflow === "visible"
  );
}

function parentOf(element: Element): Element | null {
  if (element.parentElement) return element.parentElement;
  const root = element.getRootNode();
  return root instanceof ShadowRoot ? root.host : null;
}
