import type { PageToastTheme } from "../page-toast";
import type { PageTranslateContext, PageTranslateRole } from "./context";
import type { PageTranslateDisplay, PageTranslateEngine } from "./settings";

export const PAGE_TRANSLATE_MESSAGE = {
  toggle: "page-translate:toggle",
  start: "page-translate:start",
  state: "page-translate:state",
  query: "page-translate:query",
} as const;

export const PAGE_TRANSLATE_COMMAND = "translate-page";

export const PAGE_TRANSLATE_TOAST_MS = 8_000;

export const PAGE_TRANSLATE_PORT = "page-translate";

export type PageTranslateToggleMessage = {
  type: typeof PAGE_TRANSLATE_MESSAGE.toggle;
};

export type PageTranslateStartMessage = {
  type: typeof PAGE_TRANSLATE_MESSAGE.start;
};

export type PageTranslateQueryMessage = {
  type: typeof PAGE_TRANSLATE_MESSAGE.query;
};

export type PageTranslateStateMessage = {
  type: typeof PAGE_TRANSLATE_MESSAGE.state;
  translated: boolean;
};

export type PageTranslateSessionConfig = {
  engine: PageTranslateEngine;
  targetLanguage: string;
  display: PageTranslateDisplay;
  translateMenus: boolean;
  limits: PageTranslateBatchLimits;
};

export type PageTranslateBatchLimits = {
  concurrency: number;
  maxItems: number;
  maxChars: number;
  firstItems: number;
};

export const PAGE_TRANSLATE_CONTENT = {
  page: "page",
  subtitles: "subtitles",
} as const;

export type PageTranslateContent =
  (typeof PAGE_TRANSLATE_CONTENT)[keyof typeof PAGE_TRANSLATE_CONTENT];

export type PageTranslateItem = {
  id: number;
  text: string;
  role?: PageTranslateRole;
  language?: string;
};

export type PageTranslateRequest =
  | {
      type: "start";
      pageLanguage?: string;
      title?: string;
      description?: string;
      engine?: PageTranslateEngine;
      content?: PageTranslateContent;
    }
  | {
      type: "translate";
      batch: number;
      items: PageTranslateItem[];
      context?: PageTranslateContext;
    };

export const PAGE_TRANSLATE_ERROR = {
  unavailable: "unavailable",
  rateLimited: "rateLimited",
  refused: "refused",
  network: "network",
  failed: "failed",
  allFailed: "allFailed",
} as const;

export type PageTranslateErrorKind =
  (typeof PAGE_TRANSLATE_ERROR)[keyof typeof PAGE_TRANSLATE_ERROR];

export type PageTranslateEvent =
  | { type: "session"; config: PageTranslateSessionConfig }
  | { type: "item"; batch: number; id: number; text: string }
  | { type: "partial"; batch: number; id: number; text: string }
  | { type: "done"; batch: number }
  | {
      type: "error";
      batch?: number;
      kind: PageTranslateErrorKind;
      message: string;
      theme: PageToastTheme;
    }
  | {
      type: "switched";
      engine: PageTranslateEngine;
      limits: PageTranslateBatchLimits;
      message: string;
      theme: PageToastTheme;
    }
  | { type: "view"; view: PageTranslateView };

export type PageTranslateView = Pick<
  PageTranslateSessionConfig,
  "display" | "translateMenus"
>;
