const REVEAL_ATTRIBUTES = ["class", "style", "hidden", "open", "aria-hidden"];
const RESTLESS_WINDOW_MS = 6_000;
const RESTLESS_MAX_VIEWPORT_SHARE = 0.6;

export const OBSERVE_BEFORE_ACT_MS = 1_200;

export function watchMutations(blockOf: (element: Element) => Element) {
  const started = performance.now();
  let inBatch = false;
  const changedAt = new WeakMap<Element, number>();
  let began = 0;
  let lastChange = 0;
  let blocks = new Set<Element>();
  let targets = new Set<Element>();
  const restlessArea = innerWidth * innerHeight * RESTLESS_MAX_VIEWPORT_SHARE;
  const isRegion = (element: Element) => {
    if (element === document.body || element === document.documentElement)
      return false;
    const rect = element.getBoundingClientRect();
    return rect.width * rect.height <= restlessArea;
  };
  const restless = (element: Element) => {
    for (let node: Element | null = element; node; node = node.parentElement)
      if (
        began - (changedAt.get(node) ?? -Infinity) < RESTLESS_WINDOW_MS &&
        isRegion(node)
      )
        return true;
    return false;
  };
  const record = (records: MutationRecord[]) => {
    for (const item of records) {
      const target =
        item.target instanceof Element
          ? item.target
          : item.target.parentElement;
      if (!target) continue;
      if (!inBatch) {
        const now = performance.now();
        changedAt.set(target, now);
        if (item.type !== "attributes") changedAt.set(blockOf(target), now);
        continue;
      }
      if (!restless(target)) lastChange = performance.now();
      if (item.type !== "characterData") targets.add(target);
      if (item.type !== "attributes") blocks.add(blockOf(target));
    }
  };
  const observer = new MutationObserver(record);
  observer.observe(document, {
    subtree: true,
    childList: true,
    characterData: true,
    attributes: true,
    attributeFilter: REVEAL_ATTRIBUTES,
  });
  return {
    watchedFor: () => performance.now() - started,
    begin() {
      record(observer.takeRecords());
      inBatch = true;
      began = performance.now();
      lastChange = 0;
      blocks = new Set();
      targets = new Set();
    },
    end() {
      record(observer.takeRecords());
      inBatch = false;
    },
    quietFor() {
      record(observer.takeRecords());
      return performance.now() - Math.max(lastChange, began);
    },
    changed() {
      record(observer.takeRecords());
      return lastChange > 0;
    },
    restless,
    touched(block: Element) {
      if (blocks.has(block)) return true;
      for (let node: Element | null = block; node; node = node.parentElement)
        if (targets.has(node)) return true;
      return false;
    },
  };
}
