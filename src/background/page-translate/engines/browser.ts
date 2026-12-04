import { sameLanguage } from "../../../shared/language-tags";
import { engineLanguageCode } from "../../../shared/page-translate/languages";
import { stripPlaceholders } from "../../../shared/page-translate/placeholders";
import {
  PAGE_TRANSLATE_CONTENT,
  PAGE_TRANSLATE_ERROR,
} from "../../../shared/page-translate/protocol";
import { wordCount } from "../../../shared/text";
import {
  EngineError,
  type EngineRequest,
  type TranslationEngine,
} from "./types";

type Availability =
  "unavailable" | "downloadable" | "downloading" | "available";
type TranslatorInstance = {
  translate(text: string, options?: { signal?: AbortSignal }): Promise<string>;
};
type TranslatorApi = {
  availability(options: {
    sourceLanguage: string;
    targetLanguage: string;
  }): Promise<Availability>;
  create(options: {
    sourceLanguage: string;
    targetLanguage: string;
  }): Promise<TranslatorInstance>;
};
type DetectorApi = {
  availability(): Promise<Availability>;
  create(): Promise<{
    detect(
      text: string,
    ): Promise<Array<{ detectedLanguage?: string; confidence?: number }>>;
  }>;
};

const api = () => (globalThis as { Translator?: TranslatorApi }).Translator;
const detectorApi = () =>
  (globalThis as { LanguageDetector?: DetectorApi }).LanguageDetector;

const SERVICE = "Built-in translator";
const BROWSER_SUBTITLES_CACHE_VERSION = 1;

const translators = new Map<string, Promise<TranslatorInstance>>();
let detector:
  { api: DetectorApi; instance: ReturnType<DetectorApi["create"]> } | undefined;

export function browserEngine(): TranslationEngine {
  return {
    id: "browser",
    cacheKey: "browser",
    contentCacheKeys: {
      [PAGE_TRANSLATE_CONTENT.subtitles]: `browser:subtitles:${BROWSER_SUBTITLES_CACHE_VERSION}`,
    },
    limits: { concurrency: 1, maxItems: 12, maxChars: 3000, firstItems: 4 },
    translate: translateInBrowser,
  };
}

async function translateInBrowser(request: EngineRequest) {
  const translator = api();
  if (!translator)
    throw new EngineError(PAGE_TRANSLATE_ERROR.unavailable, `${SERVICE}: none`);
  const target = engineLanguageCode("browser", request.target);
  if (!target)
    throw new EngineError(
      PAGE_TRANSLATE_ERROR.unavailable,
      `${SERVICE}: no ${request.target}`,
    );
  const { groups, language } = await groupBySource(request);
  let refusal: unknown;
  let translated = false;
  for (const [source, items] of groups) {
    if (request.signal.aborted) return;
    if (sameLanguage(source, request.target)) {
      for (const item of items) request.onItem(item.id, item.text);
      translated = true;
      continue;
    }
    let instance: TranslatorInstance;
    try {
      instance = await translatorFor(translator, source, target);
    } catch (error) {
      if (sameLanguage(source, language)) throw error;
      refusal ??= error;
      continue;
    }
    for (const item of items) {
      if (request.signal.aborted) return;
      try {
        const text = await instance.translate(item.text, {
          signal: request.signal,
        });
        translated = true;
        request.onItem(item.id, text.trim());
      } catch (error) {
        if (request.signal.aborted) return;
        if (!isItemRefusal(error)) throw error;
        refusal ??= error;
      }
    }
  }
  if (refusal && !translated) throw refusal;
}

const MIN_ITEM_CONFIDENCE = 0.6;
const MIN_ITEM_WORDS = 3;
const DETECT_CHARS = 2000;

async function groupBySource(request: EngineRequest) {
  const texts = request.items.map((item) => stripPlaceholders(item.text));
  const joined = texts.join("\n");
  const [batch, ...own] = await Promise.all([
    detect(joined.slice(0, DETECT_CHARS)),
    ...texts.map((text) =>
      wordCount(text.replace(/\p{N}+/gu, " ")) >= MIN_ITEM_WORDS
        ? detect(text)
        : undefined,
    ),
  ]);
  const whole =
    batch ??
    (request.sample
      ? await detect(
          `${stripPlaceholders(request.sample)}\n${joined}`.slice(
            -DETECT_CHARS,
          ),
        )
      : undefined);
  const hint =
    request.languageHint && !sameLanguage(request.languageHint, request.target)
      ? request.languageHint
      : undefined;
  const language =
    (whole && whole.confidence >= MIN_ITEM_CONFIDENCE
      ? whole.language
      : request.pageLanguage) ||
    whole?.language ||
    hint;
  const groups = new Map<string, EngineRequest["items"]>();
  request.items.forEach((item, index) => {
    const guess = own[index];
    const source =
      guess && guess.confidence >= MIN_ITEM_CONFIDENCE
        ? guess.language
        : item.language || language;
    if (!source)
      throw new EngineError(
        PAGE_TRANSLATE_ERROR.unavailable,
        `${SERVICE}: unknown source language`,
      );
    groups.set(source, [...(groups.get(source) ?? []), item]);
  });
  return { groups, language };
}

const TRANSLATOR_ERRORS = new Set([
  "NotAllowedError",
  "AbortError",
  "InvalidStateError",
]);

function isItemRefusal(error: unknown) {
  return error instanceof DOMException && !TRANSLATOR_ERRORS.has(error.name);
}

async function detect(text: string) {
  const languageDetector = detectorApi();
  if (!languageDetector) return undefined;
  try {
    if (detector?.api !== languageDetector)
      detector = {
        api: languageDetector,
        instance: languageDetector.availability().then((availability) => {
          if (availability === "unavailable") throw new Error(availability);
          return languageDetector.create();
        }),
      };
    const [best] = await (await detector.instance).detect(text);
    return best?.detectedLanguage && best.detectedLanguage !== "und"
      ? { language: best.detectedLanguage, confidence: best.confidence ?? 0 }
      : undefined;
  } catch {
    detector = undefined;
    return undefined;
  }
}

function translatorFor(
  translator: TranslatorApi,
  sourceLanguage: string,
  targetLanguage: string,
) {
  const key = `${sourceLanguage}>${targetLanguage}`;
  let instance = translators.get(key);
  if (!instance) {
    instance = (async () => {
      const options = { sourceLanguage, targetLanguage };
      const unavailable = (reason: unknown) =>
        new EngineError(
          PAGE_TRANSLATE_ERROR.unavailable,
          `${SERVICE}: ${key} ${reason instanceof Error ? reason.message : String(reason)}`,
        );
      let availability: Availability;
      try {
        availability = await translator.availability(options);
      } catch (error) {
        throw unavailable(error);
      }
      if (availability === "unavailable") throw unavailable(availability);
      try {
        return await translator.create(options);
      } catch (error) {
        throw unavailable(error);
      }
    })();
    instance.catch(() => translators.delete(key));
    translators.set(key, instance);
  }
  return instance;
}
