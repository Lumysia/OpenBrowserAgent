import { primaryLanguage } from "./language-tags";
import {
  hostListed,
  hostMatches,
  hostMatchPattern,
  normalizeHostList,
  webPagesExcept,
  type SiteMatchPatterns,
} from "./site-hosts";
import { knownValues, oneOf } from "./values";

export const SMART_BAR_TRIGGER = {
  selection: "selection",
  shortcut: "shortcut",
} as const;

export type SmartBarTrigger =
  (typeof SMART_BAR_TRIGGER)[keyof typeof SMART_BAR_TRIGGER];

export const SMART_BAR_SITE_MODE = {
  blockList: "blockList",
  allowList: "allowList",
} as const;

export type SmartBarSiteMode =
  (typeof SMART_BAR_SITE_MODE)[keyof typeof SMART_BAR_SITE_MODE];

export const SMART_BAR_ACTION = {
  ask: "ask",
  explain: "explain",
  translate: "translate",
  search: "search",
  copy: "copy",
  improve: "improve",
  fixGrammar: "fixGrammar",
} as const;

export type SmartBarAction =
  (typeof SMART_BAR_ACTION)[keyof typeof SMART_BAR_ACTION];

export const SMART_BAR_PAGE_ACTIONS = [
  SMART_BAR_ACTION.ask,
  SMART_BAR_ACTION.translate,
  SMART_BAR_ACTION.search,
  SMART_BAR_ACTION.copy,
] as const satisfies readonly SmartBarAction[];

export const SMART_BAR_EDIT_ACTIONS = [
  SMART_BAR_ACTION.translate,
  SMART_BAR_ACTION.ask,
] as const satisfies readonly SmartBarAction[];

export type SmartBarBuiltinAction = (typeof SMART_BAR_PAGE_ACTIONS)[number];

export const SMART_BAR_TRANSLATION_FALLBACK_LANGUAGE = "en";

export function smartBarTranslationLanguage(
  targetLanguage: string,
  sourceLanguage: string | undefined,
) {
  return sourceLanguage &&
    primaryLanguage(sourceLanguage) === primaryLanguage(targetLanguage)
    ? SMART_BAR_TRANSLATION_FALLBACK_LANGUAGE
    : targetLanguage;
}

export function isSmartBarTranslationFallback(targetLanguage: string) {
  return (
    primaryLanguage(targetLanguage) === SMART_BAR_TRANSLATION_FALLBACK_LANGUAGE
  );
}

export const SMART_BAR_MAX_TEXT_CHARS = 20_000;

export function smartBarTextTooLong(text: string) {
  return text.length > SMART_BAR_MAX_TEXT_CHARS;
}

export const SMART_BAR_SKILL_PREFIX = "skill:";

export type SmartBarSkillAction = `skill:${string}`;

export type SmartBarGenerateAction =
  typeof SMART_BAR_ACTION.translate | SmartBarSkillAction;

export const smartBarSkillAction = (name: string): SmartBarSkillAction =>
  `${SMART_BAR_SKILL_PREFIX}${name}`;

export function smartBarSkillName(action: string) {
  return action.startsWith(SMART_BAR_SKILL_PREFIX)
    ? action.slice(SMART_BAR_SKILL_PREFIX.length)
    : undefined;
}

export function isGenerateAction(
  action: string,
): action is SmartBarGenerateAction {
  return (
    action === SMART_BAR_ACTION.translate ||
    smartBarSkillName(action) !== undefined
  );
}

export type SmartBarItem =
  { action: SmartBarBuiltinAction } | { skill: string; title: string };

export type SmartBarSettings = {
  enabled: boolean;
  trigger: SmartBarTrigger;
  siteMode: SmartBarSiteMode;
  blockedHosts: string[];
  allowedHosts: string[];
  disabledPageActions: SmartBarAction[];
  disabledEditActions: SmartBarAction[];
  modelId: string;
};

export const DEFAULT_SMART_BAR_SETTINGS: SmartBarSettings = {
  enabled: false,
  trigger: SMART_BAR_TRIGGER.selection,
  siteMode: SMART_BAR_SITE_MODE.blockList,
  blockedHosts: [],
  allowedHosts: [],
  disabledPageActions: [],
  disabledEditActions: [],
  modelId: "",
};

export function normalizeSmartBarSettings(
  value: Partial<SmartBarSettings> | undefined,
): SmartBarSettings {
  const merged = { ...DEFAULT_SMART_BAR_SETTINGS, ...value };
  const actions: SmartBarAction[] = Object.values(SMART_BAR_ACTION);
  const actionList = (list: unknown) => knownValues(actions, list);
  return {
    enabled: merged.enabled === true,
    trigger: oneOf(
      Object.values(SMART_BAR_TRIGGER),
      merged.trigger,
      DEFAULT_SMART_BAR_SETTINGS.trigger,
    ),
    siteMode: oneOf(
      Object.values(SMART_BAR_SITE_MODE),
      merged.siteMode,
      DEFAULT_SMART_BAR_SETTINGS.siteMode,
    ),
    blockedHosts: normalizeHostList(merged.blockedHosts),
    allowedHosts: normalizeHostList(merged.allowedHosts),
    disabledPageActions: actionList(merged.disabledPageActions),
    disabledEditActions: actionList(merged.disabledEditActions),
    modelId: typeof merged.modelId === "string" ? merged.modelId : "",
  };
}

export function smartBarOnSelection(settings: SmartBarSettings) {
  return settings.enabled && settings.trigger === SMART_BAR_TRIGGER.selection;
}

export function withSmartBarOnSelection(
  settings: SmartBarSettings,
  on: boolean,
): SmartBarSettings {
  return on
    ? { ...settings, enabled: true, trigger: SMART_BAR_TRIGGER.selection }
    : { ...settings, enabled: false };
}

export function isSmartBarAllowedOnHost(
  settings: SmartBarSettings,
  host: string,
) {
  return settings.siteMode === SMART_BAR_SITE_MODE.allowList
    ? hostListed(settings.allowedHosts, host)
    : !hostListed(settings.blockedHosts, host);
}

export function hideSmartBarOnHost(
  settings: SmartBarSettings,
  host: string,
): SmartBarSettings {
  if (settings.siteMode === SMART_BAR_SITE_MODE.allowList)
    return {
      ...settings,
      allowedHosts: settings.allowedHosts.filter(
        (entry) => !hostMatches(host, entry),
      ),
    };
  return settings.blockedHosts.includes(host)
    ? settings
    : { ...settings, blockedHosts: [...settings.blockedHosts, host] };
}

export function showSmartBarOnHost(
  settings: SmartBarSettings,
  host: string,
): SmartBarSettings {
  if (!settings.enabled)
    return {
      ...settings,
      enabled: true,
      siteMode: SMART_BAR_SITE_MODE.allowList,
      allowedHosts: hostListed(settings.allowedHosts, host)
        ? settings.allowedHosts
        : [...settings.allowedHosts, host],
    };
  if (settings.siteMode === SMART_BAR_SITE_MODE.allowList)
    return hostListed(settings.allowedHosts, host)
      ? settings
      : { ...settings, allowedHosts: [...settings.allowedHosts, host] };
  return {
    ...settings,
    blockedHosts: settings.blockedHosts.filter(
      (entry) => !hostMatches(host, entry),
    ),
  };
}

export function isSmartBarOnHost(settings: SmartBarSettings, host: string) {
  return settings.enabled && isSmartBarAllowedOnHost(settings, host);
}

export function smartBarHideSite(settings: SmartBarSettings, host: string) {
  if (settings.siteMode !== SMART_BAR_SITE_MODE.allowList) return host;
  const covering = settings.allowedHosts.filter((entry) =>
    hostMatches(host, entry),
  );
  return covering.sort((a, b) => a.length - b.length)[0] ?? host;
}

export function smartBarMatchPatterns(
  settings: SmartBarSettings,
): SiteMatchPatterns | undefined {
  if (!settings.enabled) return undefined;
  if (settings.siteMode === SMART_BAR_SITE_MODE.allowList)
    return settings.allowedHosts.length
      ? {
          matches: settings.allowedHosts.map(hostMatchPattern),
          excludeMatches: [],
        }
      : undefined;
  return webPagesExcept(settings.blockedHosts);
}

export function smartBarActions(
  settings: SmartBarSettings,
  editable: boolean,
): SmartBarBuiltinAction[] {
  const disabled = editable
    ? settings.disabledEditActions
    : settings.disabledPageActions;
  return (editable ? SMART_BAR_EDIT_ACTIONS : SMART_BAR_PAGE_ACTIONS).filter(
    (action) => !disabled.includes(action),
  );
}

export function smartBarItems(
  settings: SmartBarSettings,
  skills: { name: string; title: string }[],
  editable: boolean,
): SmartBarItem[] {
  const shown = smartBarActions(settings, editable);
  const action = (name: SmartBarBuiltinAction): SmartBarItem[] =>
    shown.includes(name) ? [{ action: name }] : [];
  const pinned: SmartBarItem[] = skills.map(({ name, title }) => ({
    skill: name,
    title,
  }));
  return editable
    ? [
        ...pinned,
        ...action(SMART_BAR_ACTION.translate),
        ...action(SMART_BAR_ACTION.ask),
      ]
    : [
        ...action(SMART_BAR_ACTION.ask),
        ...pinned,
        ...action(SMART_BAR_ACTION.translate),
        ...action(SMART_BAR_ACTION.search),
        ...action(SMART_BAR_ACTION.copy),
      ];
}
