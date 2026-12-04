export function normalizeLanguageTag(tag: string | undefined) {
  const trimmed = tag?.trim().replace(/_/g, "-");
  if (!trimmed) return undefined;
  try {
    return Intl.getCanonicalLocales(trimmed)[0];
  } catch {
    return undefined;
  }
}

export function primaryLanguage(tag: string) {
  return (normalizeLanguageTag(tag) ?? tag).split("-")[0].toLowerCase();
}

function maximizedLocale(tag: string | undefined) {
  const normalized = normalizeLanguageTag(tag);
  if (!normalized) return undefined;
  try {
    return new Intl.Locale(normalized).maximize();
  } catch {
    return undefined;
  }
}

export function matchLanguageTag(
  tag: string | undefined,
  supported: readonly string[],
) {
  const normalized = normalizeLanguageTag(tag)?.toLowerCase();
  const wanted = maximizedLocale(tag);
  if (!normalized || !wanted) return undefined;
  const exact = supported.find(
    (code) => normalizeLanguageTag(code)?.toLowerCase() === normalized,
  );
  if (exact) return exact;
  const candidates = supported
    .map((code) => ({ code, locale: maximizedLocale(code) }))
    .filter(({ locale }) => locale?.language === wanted.language);
  const sameScript = candidates.filter(
    ({ locale }) => locale?.script === wanted.script,
  );
  const pool = sameScript.length ? sameScript : candidates;
  return (
    pool.find(({ locale }) => locale?.region === wanted.region) ?? pool[0]
  )?.code;
}

export function sameLanguage(a: string | undefined, b: string | undefined) {
  const left = maximizedLocale(a);
  const right = maximizedLocale(b);
  if (!left || !right) return false;
  return (
    macroLanguage(left.language) === macroLanguage(right.language) &&
    left.script === right.script
  );
}

function macroLanguage(language: string) {
  return language === "no" ? "nb" : language;
}
