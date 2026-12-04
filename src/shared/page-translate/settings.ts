import { matchLanguageTag, normalizeLanguageTag } from "../language-tags";
import { PAGE_TRANSLATE_LANGUAGES } from "./languages";
import {
  hostListed,
  hostMatches,
  normalizeHostList,
  webPagesExcept,
  type SiteMatchPatterns,
} from "../site-hosts";
import { oneOf } from "../values";
import {
  DEFAULT_SUBTITLE_STYLE,
  normalizeSubtitleStyle,
  type SubtitleStyle,
} from "../video-subtitles/style";

export const PAGE_TRANSLATE_ENGINE = {
  model: "model",
  browser: "browser",
  google: "google",
  microsoft: "microsoft",
} as const;

export type PageTranslateEngine =
  (typeof PAGE_TRANSLATE_ENGINE)[keyof typeof PAGE_TRANSLATE_ENGINE];

export const PAGE_TRANSLATE_ENGINES = Object.values(PAGE_TRANSLATE_ENGINE);

export const FREE_CLOUD_ENGINES: readonly PageTranslateEngine[] = [
  PAGE_TRANSLATE_ENGINE.google,
  PAGE_TRANSLATE_ENGINE.microsoft,
];

export const PAGE_TRANSLATE_FALLBACK: Partial<
  Record<PageTranslateEngine, PageTranslateEngine>
> = {
  [PAGE_TRANSLATE_ENGINE.google]: PAGE_TRANSLATE_ENGINE.microsoft,
  [PAGE_TRANSLATE_ENGINE.microsoft]: PAGE_TRANSLATE_ENGINE.google,
};

export function pageTranslateUsesModel(engine: PageTranslateEngine) {
  return engine === PAGE_TRANSLATE_ENGINE.model;
}

export const PAGE_TRANSLATE_DISPLAY = {
  bilingual: "bilingual",
  translation: "translation",
} as const;

export type PageTranslateDisplay =
  (typeof PAGE_TRANSLATE_DISPLAY)[keyof typeof PAGE_TRANSLATE_DISPLAY];

export type PageTranslateSettings = {
  engine: PageTranslateEngine;
  modelId: string;
  targetLanguage: string;
  display: PageTranslateDisplay;
  translateMenus: boolean;
  videoSubtitles: boolean;
  subtitleStyle: SubtitleStyle;
  pageButton: boolean;
  pageButtonHiddenHosts: string[];
};

export const DEFAULT_PAGE_TRANSLATE_SETTINGS: PageTranslateSettings = {
  engine: PAGE_TRANSLATE_ENGINE.browser,
  modelId: "",
  targetLanguage: "",
  display: PAGE_TRANSLATE_DISPLAY.bilingual,
  translateMenus: false,
  videoSubtitles: false,
  subtitleStyle: DEFAULT_SUBTITLE_STYLE,
  pageButton: true,
  pageButtonHiddenHosts: [],
};

export function normalizePageTranslateSettings(
  value: Partial<PageTranslateSettings> | undefined,
): PageTranslateSettings {
  const engine = oneOf(
    PAGE_TRANSLATE_ENGINES,
    value?.engine,
    DEFAULT_PAGE_TRANSLATE_SETTINGS.engine,
  );
  const display = oneOf(
    Object.values(PAGE_TRANSLATE_DISPLAY),
    value?.display,
    DEFAULT_PAGE_TRANSLATE_SETTINGS.display,
  );
  const flag = (key: "translateMenus" | "videoSubtitles" | "pageButton") =>
    typeof value?.[key] === "boolean"
      ? value[key]
      : DEFAULT_PAGE_TRANSLATE_SETTINGS[key];
  return {
    engine,
    modelId: typeof value?.modelId === "string" ? value.modelId : "",
    targetLanguage:
      (typeof value?.targetLanguage === "string" &&
        normalizeLanguageTag(value.targetLanguage)) ||
      "",
    display,
    translateMenus: flag("translateMenus"),
    videoSubtitles: flag("videoSubtitles"),
    subtitleStyle: normalizeSubtitleStyle(value?.subtitleStyle),
    pageButton: flag("pageButton"),
    pageButtonHiddenHosts: normalizeHostList(value?.pageButtonHiddenHosts),
  };
}

export function pageButtonMatchPatterns(
  settings: PageTranslateSettings,
): SiteMatchPatterns | undefined {
  return settings.pageButton
    ? webPagesExcept(settings.pageButtonHiddenHosts)
    : undefined;
}

export function isPageButtonShownOn(
  settings: PageTranslateSettings,
  host: string,
) {
  return (
    settings.pageButton && !hostListed(settings.pageButtonHiddenHosts, host)
  );
}

export function hidePageButtonOnHost(
  settings: PageTranslateSettings,
  host: string,
): PageTranslateSettings {
  return hostListed(settings.pageButtonHiddenHosts, host)
    ? settings
    : {
        ...settings,
        pageButtonHiddenHosts: [...settings.pageButtonHiddenHosts, host],
      };
}

export function translateIntoLanguage(
  settings: PageTranslateSettings,
  uiLanguage: string | undefined,
) {
  return (
    matchTargetLanguage(settings.targetLanguage) ||
    matchTargetLanguage(uiLanguage) ||
    "en"
  );
}

export function matchTargetLanguage(tag: string | undefined) {
  return matchLanguageTag(tag, PAGE_TRANSLATE_TAGS);
}

const PAGE_TRANSLATE_TAGS = PAGE_TRANSLATE_LANGUAGES.map(({ tag }) => tag);
