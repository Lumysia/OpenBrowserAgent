import type { PageToastTheme } from "../page-toast";

export const PAGE_BUTTON_HOST_ATTRIBUTE = "data-oba-page-button";

export const PAGE_BUTTON_MESSAGE = {
  config: "page-translate-button:config",
  toggle: "page-translate-button:toggle",
  hideOnSite: "page-translate-button:hide-on-site",
  hideEverywhere: "page-translate-button:hide-everywhere",
  position: "page-translate-button:position",
} as const;

export type PageButtonPositionMessage = {
  type: typeof PAGE_BUTTON_MESSAGE.position;
  position: PageButtonPosition;
};

export const PAGE_BUTTON_EDGES = ["left", "right", "top", "bottom"] as const;
export type PageButtonEdge = (typeof PAGE_BUTTON_EDGES)[number];

export type PageButtonPosition = {
  edge: PageButtonEdge;
  along: number;
};

export const DEFAULT_PAGE_BUTTON_POSITION: PageButtonPosition = {
  edge: "right",
  along: 2 / 3,
};

export function normalizePageButtonPosition(
  value: unknown,
): PageButtonPosition {
  const { edge, along } = (value || {}) as Partial<PageButtonPosition>;
  if (
    !PAGE_BUTTON_EDGES.includes(edge as PageButtonEdge) ||
    typeof along !== "number" ||
    !Number.isFinite(along)
  )
    return DEFAULT_PAGE_BUTTON_POSITION;
  return {
    edge: edge as PageButtonEdge,
    along: Math.min(1, Math.max(0, along)),
  };
}

export type PageButtonConfig = {
  enabled: boolean;
  targetLanguage: string;
  position: PageButtonPosition;
  labels: {
    translate: string;
    showOriginal: string;
    translating: string;
    hide: string;
    hideOnSite: string;
    hideEverywhere: string;
    move: string;
  };
  theme: PageToastTheme;
};

export type PageTranslateShared = {
  translated: boolean;
  starting: boolean;
  listeners: Set<() => void>;
};

const SHARED = Symbol.for("oba.pageTranslate.shared");

export function pageTranslateShared(): PageTranslateShared {
  const scope = globalThis as unknown as Record<symbol, PageTranslateShared>;
  return (scope[SHARED] ??= {
    translated: false,
    starting: false,
    listeners: new Set(),
  });
}

export function setPageTranslateShared(
  change: Partial<Omit<PageTranslateShared, "listeners">>,
) {
  const shared = pageTranslateShared();
  if (
    (change.translated ?? shared.translated) === shared.translated &&
    (change.starting ?? shared.starting) === shared.starting
  )
    return;
  Object.assign(shared, change);
  shared.listeners.forEach((listener) => listener());
}
