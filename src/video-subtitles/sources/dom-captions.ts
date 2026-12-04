import {
  declaredLanguage,
  hideCaptionBox,
  holdsSkipped,
  isOverVideo,
  isSkipped,
  playerOf,
  shownText,
} from "../player";
import {
  animatesSideways,
  DANMAKU,
  isStream,
  linesIn,
  movedSideways,
  type Box,
} from "./danmaku";
import { watchPointedControls } from "./pointed-controls";

const CHANGES_TO_LOCK = 2;
const SETTLE_MS = 400;
const MAX_SETTLE_MS = 2_500;
const MAX_AREA_SHARE = 0.5;
const MAX_LINE_CHARS = 300;

export function watchDomCaptions(
  video: HTMLVideoElement,
  {
    onText,
    onLine,
  }: {
    onText: (text: string) => void;
    onLine: (text: string, language?: string) => void;
  },
) {
  const player = playerOf(video);
  const pointer = watchPointedControls(player, video);
  let changes = new WeakMap<
    Element,
    { count: number; text: string; first: Box }
  >();
  const refused = new WeakSet<Element>();
  const added = new WeakMap<Element, { item: Element; at: number }[]>();
  let box: Element | undefined;
  let boxParent: Element | undefined;
  let show: (() => void) | undefined;
  let text = "";
  let settled = "";
  let settleTimer: number | undefined;
  let changedAt = 0;

  function isCandidate(element: Element) {
    if (element === player || element.contains(video)) return false;
    if (isSkipped(element) || holdsSkipped(element)) return false;
    if (!isOverVideo(element, video)) return false;
    const rect = element.getBoundingClientRect();
    const frame = video.getBoundingClientRect();
    if (rect.width * rect.height > frame.width * frame.height * MAX_AREA_SHARE)
      return false;
    const value = shownText(element);
    return value.length <= MAX_LINE_CHARS && /\p{L}/u.test(value);
  }

  function outerBox(element: Element) {
    let current = element;
    const value = shownText(element);
    while (
      current.parentElement &&
      current.parentElement !== player &&
      !current.parentElement.contains(video) &&
      shownText(current.parentElement) === value
    )
      current = current.parentElement;
    return current;
  }

  function isLayer(element: Element | null): element is Element {
    return !!element && element !== player && !element.contains(video);
  }

  function isRefused(element: Element) {
    for (
      let current: Element | null = element;
      current && current !== player;
      current = current.parentElement
    )
      if (refused.has(current)) return true;
    return false;
  }

  function refuse(layer: Element) {
    refused.add(layer);
    if (box && layer.contains(box)) {
      unlock();
      update("");
    }
  }

  function commentLayer(outer: Element, element: Element, first?: Box) {
    const container = outer.parentElement;
    if (linesIn(outer, isSkipped) > DANMAKU.maxLines) return outer;
    if (isLayer(container) && linesIn(container, isSkipped) > DANMAKU.maxLines)
      return container;
    const frame = video.getBoundingClientRect();
    if (
      animatesSideways(outer, false) ||
      (first &&
        movedSideways(first, element.getBoundingClientRect(), frame.width))
    )
      return isLayer(container) ? container : outer;
    if (animatesSideways(outer, true)) return outer;
    return undefined;
  }

  function track(container: Element, items: Element[], now: number) {
    if (!isLayer(container) || refused.has(container)) return;
    const recent = (added.get(container) ?? []).filter(
      ({ item, at }) => item.isConnected && now - at <= DANMAKU.streamMs,
    );
    for (const item of items) recent.push({ item, at: now });
    added.set(container, recent);
    if (
      isStream(
        recent.map(({ at }) => at),
        now,
      )
    )
      refuse(container);
  }

  function lock(outer: Element) {
    box = outer;
    boxParent = box.parentElement ?? undefined;
    show = hideCaptionBox(box);
  }

  function unlock() {
    show?.();
    show = undefined;
    box = undefined;
  }

  function release() {
    unlock();
    boxParent = undefined;
    changes = new WeakMap();
    update("");
  }

  function update(value: string) {
    if (value === text) return;
    text = value;
    onText(value);
    const now = performance.now();
    if (!changedAt) changedAt = now;
    clearTimeout(settleTimer);
    const wait = Math.max(
      0,
      Math.min(SETTLE_MS, changedAt + MAX_SETTLE_MS - now),
    );
    settleTimer = window.setTimeout(settle, wait);
  }

  function settle() {
    changedAt = 0;
    if (text && text !== settled) {
      settled = text;
      onLine(text, box && declaredLanguage(box, player));
    }
  }

  const observer = new MutationObserver((records) => {
    if (box && !box.isConnected) {
      unlock();
      update("");
    }
    const playing = !video.paused;
    const now = performance.now();
    const seen = new Set<Element>();
    const changed: Element[] = [];
    for (const record of records) {
      const target =
        record.type === "characterData"
          ? record.target.parentElement
          : (record.target as Element);
      if (!target || isRefused(target)) continue;
      const items = [...record.addedNodes].filter(
        (node): node is Element =>
          node.nodeType === Node.ELEMENT_NODE &&
          /\p{L}/u.test(node.textContent ?? ""),
      );
      if (playing && items.length) track(target, items, now);
      changed.push(target, ...items);
    }
    if (box) {
      const value = shownText(box);
      if (pointer.isTooltip(value)) release();
      else update(value);
      return;
    }
    if (!playing) return;
    for (const element of changed) {
      if (seen.has(element)) continue;
      seen.add(element);
      if (isRefused(element) || !isCandidate(element)) continue;
      const value = shownText(element);
      if (pointer.isTooltip(value)) {
        changes.delete(element);
        continue;
      }
      const previous = changes.get(element);
      if (previous?.text === value) continue;
      const pointed = pointer.recentlyPointed();
      const count = (previous?.count ?? 0) + (pointed ? 0 : 1);
      changes.set(element, {
        count,
        text: value,
        first: previous?.first ?? element.getBoundingClientRect(),
      });
      if (
        pointed ||
        (count < CHANGES_TO_LOCK && element.parentElement !== boxParent)
      )
        continue;
      const outer = outerBox(element);
      const layer = commentLayer(outer, element, previous?.first);
      if (layer) {
        refuse(layer);
        continue;
      }
      lock(outer);
      update(value);
      return;
    }
  });
  observer.observe(player, {
    subtree: true,
    childList: true,
    characterData: true,
  });

  return {
    get found() {
      return !!box;
    },
    dispose() {
      observer.disconnect();
      pointer.dispose();
      clearTimeout(settleTimer);
      unlock();
    },
  };
}
