import type { PageTranslateContext } from "../../../shared/page-translate/context";
import type { TermExample } from "../term-memory";
import {
  PAGE_TRANSLATE_CONTENT,
  type PageTranslateBatchLimits,
  type PageTranslateContent,
  type PageTranslateErrorKind,
  type PageTranslateItem,
} from "../../../shared/page-translate/protocol";

export type EngineRequest = {
  items: PageTranslateItem[];
  target: string;
  pageLanguage?: string;
  languageHint?: string;
  sample?: string;
  pageTitle?: string;
  content?: PageTranslateContent;
  pageDescription?: string;
  context?: PageTranslateContext;
  terms?: TermExample[];
  signal: AbortSignal;
  onItem: (id: number, text: string) => void;
  onPartial?: (id: number, text: string) => void;
};

export type TranslationEngine = {
  id: string;
  cacheKey: string;
  contentCacheKeys?: Partial<Record<PageTranslateContent, string>>;
  limits: PageTranslateBatchLimits;
  translate: (request: EngineRequest) => Promise<void>;
};

export class EngineError extends Error {
  constructor(
    readonly kind: PageTranslateErrorKind,
    message: string,
    readonly retryAfterMs?: number,
    readonly tooLarge = false,
  ) {
    super(message);
    this.name = "EngineError";
  }
}

export function engineCacheKey(
  engine: TranslationEngine,
  content: PageTranslateContent = PAGE_TRANSLATE_CONTENT.page,
) {
  return engine.contentCacheKeys?.[content] ?? engine.cacheKey;
}
