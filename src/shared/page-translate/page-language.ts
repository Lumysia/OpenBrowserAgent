import {
  normalizeLanguageTag,
  primaryLanguage,
  sameLanguage,
} from "../language-tags";
import type { LanguageDetection } from "../speech-language";

export const PAGE_LANGUAGE_SAMPLE_CHARS = 1000;
export const PAGE_LANGUAGE_MIN_CHARS = 80;
export const PAGE_LANGUAGE_CONFIDENCE = 0.6;

export function pageLanguage(
  declared: string | undefined,
  detections: readonly LanguageDetection[] | undefined,
) {
  const tag = normalizeLanguageTag(declared);
  const page = tag && tag !== "und" ? tag : undefined;
  const best = detections?.reduce<LanguageDetection | undefined>(
    (top, item) => (!top || item.confidence > top.confidence ? item : top),
    undefined,
  );
  const detected =
    best && best.confidence >= PAGE_LANGUAGE_CONFIDENCE
      ? normalizeLanguageTag(best.detectedLanguage)
      : undefined;
  if (!detected || detected === "und") return page;
  return page && primaryLanguage(page) === primaryLanguage(detected)
    ? page
    : detected;
}

export function offerPageTranslation(
  language: string | undefined,
  target: string,
) {
  return !language || !sameLanguage(language, target);
}

export function pageButtonShown(
  config: { enabled: boolean; targetLanguage: string } | undefined,
  page: { language: string | undefined } | undefined,
  active: boolean,
) {
  if (!config?.enabled) return false;
  if (active) return true;
  return !!page && offerPageTranslation(page.language, config.targetLanguage);
}
