import type { Rect } from "./selection";

const SMART_BAR_GAP = 8;
export const SMART_BAR_MARGIN = 8;
const HALF_LINE_PX = 12;

export type Placement = {
  left: number;
  top: number;
  side: "below" | "above";
  originX: number;
  offscreen: boolean;
};

export function placeSmartBar({
  anchor,
  x,
  size,
  viewport,
}: {
  anchor: Rect;
  x?: number;
  size: { width: number; height: number };
  viewport: { width: number; height: number };
}): Placement {
  const clamp = (value: number, max: number) =>
    Math.max(SMART_BAR_MARGIN, Math.min(value, max - SMART_BAR_MARGIN));
  const centre = x ?? (anchor.left + anchor.right) / 2;
  const left = clamp(centre - size.width / 2, viewport.width - size.width);
  const below = anchor.bottom + SMART_BAR_GAP;
  const above = anchor.top - SMART_BAR_GAP - size.height;
  const fitsBelow = below + size.height <= viewport.height - SMART_BAR_MARGIN;
  const side = fitsBelow || above < SMART_BAR_MARGIN ? "below" : "above";
  const top =
    side === "below" ? clamp(below, viewport.height - size.height) : above;
  return {
    left,
    top,
    side,
    originX: Math.max(0, Math.min(size.width, centre - left)),
    offscreen: anchor.bottom < 0 || anchor.top > viewport.height,
  };
}

export function anchorRect(
  base: Rect,
  pointOffset: { x: number; y: number } | undefined,
  controlLine: boolean,
): Rect {
  if (!controlLine || !pointOffset) return base;
  const y = base.top + pointOffset.y;
  return {
    left: base.left + pointOffset.x,
    right: base.left + pointOffset.x,
    top: y - HALF_LINE_PX,
    bottom: y + HALF_LINE_PX,
  };
}
