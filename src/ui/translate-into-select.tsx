import { PAGE_TRANSLATE_LANGUAGES } from "../shared/page-translate/languages";
import {
  matchTargetLanguage,
  normalizePageTranslateSettings,
} from "../shared/page-translate/settings";
import { storage } from "../shared/storage";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./components";
import { useMessages, useUiLanguage } from "./messages";
import { useStoredState } from "./useStoredState";

const FOLLOW_INTERFACE = "interface";

export function useTranslateInto() {
  const [preferences, setPreferences] = useStoredState(storage.preferences);
  const value =
    preferences &&
    normalizePageTranslateSettings(preferences.pageTranslate).targetLanguage;
  const set = (targetLanguage: string) =>
    setPreferences((previous) => ({
      ...previous,
      pageTranslate: {
        ...normalizePageTranslateSettings(previous.pageTranslate),
        targetLanguage,
      },
    }));
  return [value, set] as const;
}

export function TranslateIntoSelect({
  variant,
}: {
  variant?: "field" | "inline";
}) {
  const [value, onChange] = useTranslateInto();
  const language = useUiLanguage();
  const p = useMessages().pageTranslate;
  const names = displayNames(language);
  const interfaceLanguage = matchTargetLanguage(language) || "en";
  const loading = value === undefined;
  return (
    <Select
      value={loading ? "" : value || FOLLOW_INTERFACE}
      disabled={loading}
      onValueChange={(next) => onChange(next === FOLLOW_INTERFACE ? "" : next)}
    >
      <SelectTrigger variant={variant} aria-label={p.targetLanguage}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={FOLLOW_INTERFACE}>
          {p.followInterface.replace("{language}", names(interfaceLanguage))}
        </SelectItem>
        {PAGE_TRANSLATE_LANGUAGES.map(({ tag }) => (
          <SelectItem key={tag} value={tag}>
            {names(tag)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

const NAMED_BY_SCRIPT: Record<string, string> = {
  "zh-CN": "zh-Hans",
  "zh-TW": "zh-Hant",
};

function displayNames(language: string | undefined) {
  let names: Intl.DisplayNames | undefined;
  try {
    names = new Intl.DisplayNames([language || "en"], { type: "language" });
  } catch {
    names = undefined;
  }
  return (tag: string) => names?.of(NAMED_BY_SCRIPT[tag] ?? tag) || tag;
}
