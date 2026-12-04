import { normalizeLanguageTag } from "./language-tags";

export function languageName(
  code: string,
  { inLanguage = "en", fallback = "English" } = {},
) {
  const tag = normalizeLanguageTag(code);
  if (!tag) return fallback;
  try {
    return (
      new Intl.DisplayNames([inLanguage], { type: "language" }).of(tag) ||
      fallback
    );
  } catch {
    return fallback;
  }
}
