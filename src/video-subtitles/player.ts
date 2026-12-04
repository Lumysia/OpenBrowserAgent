import { OWN_ATTRIBUTE } from "./overlay";
import { CONTROLS } from "./sources/pointed-controls";

const PLAYER_AREA_SHARE = 1.6;
export const HIDDEN_ATTRIBUTE = "data-oba-hidden-captions";
const HIDDEN_CSS = `[${HIDDEN_ATTRIBUTE}], [${HIDDEN_ATTRIBUTE}] * { opacity: 0 !important; pointer-events: none !important; }`;

const area = (element: Element) => {
  const rect = element.getBoundingClientRect();
  return rect.width * rect.height;
};

export function playerOf(video: HTMLVideoElement) {
  const own = area(video);
  let player: Element = video.parentElement ?? video;
  for (
    let parent = player.parentElement;
    parent && parent !== document.body && parent !== document.documentElement;
    parent = parent.parentElement
  ) {
    if (own > 0 && area(parent) > own * PLAYER_AREA_SHARE) break;
    player = parent;
  }
  return player;
}

export function shownText(element: Element) {
  return ((element as HTMLElement).innerText ?? element.textContent ?? "")
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .trim();
}

export function declaredLanguage(element: Element, player: Element) {
  const marked = element.closest("[lang]");
  return (
    (marked &&
      player.contains(marked) &&
      marked.getAttribute("lang")?.trim()) ||
    undefined
  );
}

export function isSkipped(element: Element) {
  return !!(element.closest(`[${OWN_ATTRIBUTE}]`) || element.closest(CONTROLS));
}

export function holdsSkipped(element: Element) {
  return !!element.querySelector(`[${OWN_ATTRIBUTE}], ${CONTROLS}`);
}

export function isOverVideo(element: Element, video: HTMLVideoElement) {
  const rect = element.getBoundingClientRect();
  const frame = video.getBoundingClientRect();
  if (!rect.width || !rect.height) return false;
  const x = rect.left + rect.width / 2;
  const y = rect.top + rect.height / 2;
  return (
    x >= frame.left && x <= frame.right && y >= frame.top && y <= frame.bottom
  );
}

const hiders = new WeakMap<Element, number>();
const sheets = new WeakMap<Document | ShadowRoot, HTMLStyleElement>();

function ensureSheet(root: Document | ShadowRoot) {
  let style = sheets.get(root);
  if (style?.isConnected) return;
  style ??= document.createElement("style");
  style.setAttribute(OWN_ATTRIBUTE, "");
  style.textContent = HIDDEN_CSS;
  sheets.set(root, style);
  const parent =
    root instanceof ShadowRoot ? root : root.head || root.documentElement;
  parent.append(style);
}

export function hideCaptionBox(element: Element) {
  const root = element.getRootNode();
  if (root instanceof Document || root instanceof ShadowRoot) ensureSheet(root);
  hiders.set(element, (hiders.get(element) ?? 0) + 1);
  element.setAttribute(HIDDEN_ATTRIBUTE, "");
  let released = false;
  return () => {
    if (released) return;
    released = true;
    const count = (hiders.get(element) ?? 1) - 1;
    if (count > 0) return void hiders.set(element, count);
    hiders.delete(element);
    element.removeAttribute(HIDDEN_ATTRIBUTE);
  };
}
