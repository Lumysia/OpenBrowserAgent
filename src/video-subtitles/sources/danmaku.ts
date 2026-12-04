export const DANMAKU = {
  maxLines: 3,
  moveShare: 0.02,
  minMovePx: 8,
  streamItems: 5,
  streamMs: 3_000,
  maxTextNodes: 200,
} as const;

export type Box = {
  left: number;
  top: number;
  right: number;
  bottom: number;
};

function sameLine(a: Box, b: Box) {
  const height = Math.min(a.bottom - a.top, b.bottom - b.top);
  const overlap = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  if (overlap < height / 2) return false;
  const gap = Math.max(a.left, b.left) - Math.min(a.right, b.right);
  return gap <= height;
}

export function countLines(boxes: readonly Box[]) {
  const root = boxes.map((_, index) => index);
  const find = (index: number): number => {
    while (root[index] !== index) index = root[index] = root[root[index]!]!;
    return index;
  };
  for (let i = 0; i < boxes.length; i++)
    for (let j = i + 1; j < boxes.length; j++)
      if (sameLine(boxes[i]!, boxes[j]!)) root[find(i)] = find(j);
  return boxes.filter((_, index) => find(index) === index).length;
}

export function movedSideways(before: Box, after: Box, frameWidth: number) {
  const least = Math.max(DANMAKU.minMovePx, frameWidth * DANMAKU.moveShare);
  const left = after.left - before.left;
  const right = after.right - before.right;
  return (
    Math.abs(left) >= least &&
    Math.abs(right) >= least &&
    Math.sign(left) === Math.sign(right)
  );
}

export function isStream(added: readonly number[], now: number) {
  return (
    added.filter((at) => now - at <= DANMAKU.streamMs).length >=
    DANMAKU.streamItems
  );
}

const SIDEWAYS = [
  "transform",
  "translate",
  "left",
  "right",
  "marginLeft",
  "marginRight",
  "insetInlineStart",
  "insetInlineEnd",
  "inset",
] as const;
const NONE_BY_DEFAULT = new Set<string>(["transform", "translate"]);

const zero = (value: string) =>
  value === "none" || /^[-+]?0*\.?0*(px|%)?$/.test(value) ? "0" : value;

function sidewaysPart(property: string, value: string) {
  const parts = value.trim().split(/\s+/);
  if (property === "transform")
    return (
      [
        ...value.matchAll(
          /(matrix3d|matrix|translate3d|translatex|translate)\(([^)]*)\)/gi,
        ),
      ]
        .map(([, name, args]) => {
          const values = args!.split(",").map((part) => part.trim());
          const kind = name!.toLowerCase();
          const x =
            kind === "matrix"
              ? values[4]
              : kind === "matrix3d"
                ? values[12]
                : values[0];
          return zero(x ?? "");
        })
        .join(" ") || "0"
    );
  if (property === "translate") return zero(parts[0] ?? "");
  if (property === "inset")
    return [parts[1] ?? parts[0], parts[3] ?? parts[1] ?? parts[0]]
      .map((part) => zero(part ?? ""))
      .join(" ");
  return zero(value.trim());
}

export function movesSideways(keyframes: readonly Record<string, unknown>[]) {
  return SIDEWAYS.some((property) => {
    const values = new Set<string>();
    for (const frame of keyframes) {
      const value = frame[property];
      if (typeof value === "string") values.add(sidewaysPart(property, value));
      else if (NONE_BY_DEFAULT.has(property)) values.add("0");
    }
    return values.size > 1;
  });
}

export function animatesSideways(element: Element, subtree: boolean) {
  return (element.getAnimations?.({ subtree }) ?? []).some(
    (animation) =>
      animation.playState === "running" &&
      animation.effect instanceof KeyframeEffect &&
      movesSideways(animation.effect.getKeyframes()),
  );
}

export function linesIn(scope: Element, skip: (element: Element) => boolean) {
  const walker = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  const boxes: Box[] = [];
  let seen = 0;
  for (
    let node = walker.nextNode();
    node && seen < DANMAKU.maxTextNodes;
    node = walker.nextNode()
  ) {
    const parent = node.parentElement;
    if (
      !parent ||
      !/\p{L}/u.test(node.nodeValue ?? "") ||
      parent.closest("rt, rp") ||
      skip(parent)
    )
      continue;
    seen++;
    range.selectNodeContents(node);
    for (const rect of range.getClientRects())
      if (rect.width && rect.height) boxes.push(rect);
  }
  return countLines(boxes);
}
