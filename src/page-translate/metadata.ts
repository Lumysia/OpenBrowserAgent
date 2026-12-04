import { isNameList } from "../shared/page-translate/names";
import { compact, wordCount } from "../shared/text";

type LocaleWords = {
  relative: Set<string>;
  words: string[];
  compact: string[];
  units: () => Set<string>;
};

const longestFirst = (words: Set<string>) =>
  [...words].sort((a, b) => b.length - a.length);

const UNITS: Intl.RelativeTimeFormatUnit[] = [
  "second",
  "minute",
  "hour",
  "day",
  "week",
  "month",
  "year",
];
const COUNTS = [1, 2, 3, 5, 11, 21, 100];
const STYLES: Intl.RelativeTimeFormatStyle[] = ["long", "short", "narrow"];

const cache = new Map<string, LocaleWords>();

const normalize = (text: string) =>
  compact(text.toLowerCase().replace(/\d+(?:[.,:]\d+)*/g, "#"));

const COMPACT_SAMPLES = [1e3, 1e4, 1e5, 1e6, 1e7, 1e8, 1e9, 1e10, 1e12];

function localeWords(language: string): LocaleWords {
  const known = cache.get(language);
  if (known) return known;
  const relative = new Set<string>();
  const words = new Set<string>();
  for (const style of STYLES) {
    const always = new Intl.RelativeTimeFormat(language, {
      style,
      numeric: "always",
    });
    const auto = new Intl.RelativeTimeFormat(language, {
      style,
      numeric: "auto",
    });
    for (const unit of UNITS) {
      for (const count of COUNTS) {
        relative.add(normalize(always.format(-count, unit)));
        relative.add(normalize(always.format(count, unit)));
      }
      for (const count of [-1, 0, 1])
        relative.add(normalize(auto.format(count, unit)));
    }
  }
  const sample = (
    options: Intl.DateTimeFormatOptions,
    count: number,
    date: (index: number) => number,
  ) => {
    const format = new Intl.DateTimeFormat(language, options);
    for (let index = 0; index < count; index++)
      for (const part of format.formatToParts(new Date(date(index))))
        if (part.type !== "literal" && /\p{L}/u.test(part.value))
          words.add(normalize(part.value).replace(/\.$/, ""));
  };
  for (const width of ["long", "short"] as const) {
    sample({ month: width, timeZone: "UTC" }, 12, (index) =>
      Date.UTC(2024, index, 1),
    );
    sample({ weekday: width, timeZone: "UTC" }, 7, (index) =>
      Date.UTC(2024, 0, 1 + index),
    );
  }
  sample({ hour: "numeric", hour12: true, timeZone: "UTC" }, 24, (index) =>
    Date.UTC(2024, 0, 1, index),
  );
  for (const dateStyle of ["full", "long", "medium"] as const)
    for (const part of new Intl.DateTimeFormat(language, {
      dateStyle,
      timeZone: "UTC",
    }).formatToParts(new Date(Date.UTC(2024, 9, 14))))
      if (part.type === "literal")
        for (const word of normalize(part.value).match(/\p{L}+/gu) || [])
          words.add(word);
  const suffixes = new Set<string>();
  for (const compactDisplay of ["short", "long"] as const) {
    const format = new Intl.NumberFormat(language, {
      notation: "compact",
      compactDisplay,
    });
    for (const sample of COMPACT_SAMPLES)
      for (const part of format.formatToParts(sample))
        if (part.type === "compact") suffixes.add(part.value.toLowerCase());
  }
  const result = {
    relative,
    words: longestFirst(words),
    compact: longestFirst(suffixes),
    units: once(() => unitWords(language)),
  };
  cache.set(language, result);
  return result;
}

function once<T>(make: () => T) {
  let value: T | undefined;
  return () => (value ??= make());
}

function unitWords(language: string) {
  const units = new Set<string>();
  const supported = (key: "unit" | "currency") =>
    typeof Intl.supportedValuesOf === "function"
      ? Intl.supportedValuesOf(key)
      : [];
  const add = (format: Intl.NumberFormat, types: string[]) => {
    for (const part of format.formatToParts(2))
      if (types.includes(part.type))
        for (const word of part.value.match(/\p{L}+/gu) || []) units.add(word);
  };
  for (const unit of supported("unit"))
    for (const unitDisplay of ["short", "narrow"] as const)
      add(
        new Intl.NumberFormat(language, { style: "unit", unit, unitDisplay }),
        ["unit"],
      );
  for (const currency of supported("currency")) {
    units.add(currency);
    for (const currencyDisplay of ["symbol", "narrowSymbol"] as const)
      add(
        new Intl.NumberFormat(language, {
          style: "currency",
          currency,
          currencyDisplay,
        }),
        ["currency"],
      );
  }
  return units;
}

function languagesOf(language: string | undefined) {
  if (language)
    try {
      return Intl.getCanonicalLocales(language);
    } catch {}
  return typeof navigator === "object" ? [...navigator.languages] : [];
}

const merged = new Map<string, LocaleWords>();

function wordsOf(language: string | undefined): LocaleWords {
  const languages = languagesOf(language);
  const key = languages.join(",");
  const known = merged.get(key);
  if (known) return known;
  const relative = new Set<string>();
  const words = new Set<string>();
  const compact = new Set<string>();
  const locales: LocaleWords[] = [];
  for (const tag of languages) {
    let known: LocaleWords;
    try {
      known = localeWords(tag);
    } catch {
      continue;
    }
    known.relative.forEach((word) => relative.add(word));
    known.words.forEach((word) => words.add(word));
    known.compact.forEach((word) => compact.add(word));
    locales.push(known);
  }
  const result = {
    relative,
    words: longestFirst(words),
    compact: longestFirst(compact),
    units: once(
      () => new Set(locales.flatMap((locale) => [...locale.units()])),
    ),
  };
  merged.set(key, result);
  return result;
}

const COUNTED_MAX_WORDS = 2;

export type Metadata = "name" | "number" | "date";

type MetadataContext = {
  language?: string;
  label?: boolean;
  name?: boolean;
};

export function metadataOf(
  text: string,
  { language, label = false, name = false }: MetadataContext = {},
): Metadata | undefined {
  const trimmed = compact(text.replace(NOTE_MARK, " "));
  if (!trimmed) return undefined;
  const words = wordsOf(language);
  if (isDate(trimmed, words)) return "date";
  const count = countOf(trimmed, words);
  if (isNumber(trimmed, words) || count === "compact" || (label && count))
    return "number";
  if (SITE_NAME.test(trimmed) || isLabelRow(trimmed)) return "name";
  if (name && isNameList(trimmed)) return "name";
  const value = LABELED.exec(trimmed)?.[1];
  if (
    value &&
    (isNumber(value, words) || countOf(value, words) || isDate(value, words))
  )
    return "number";
  return undefined;
}

const LEADING_NUMBER = /^[+~]? ?\d[\d.,]*/u;

function countOf(trimmed: string, words: LocaleWords) {
  const number = LEADING_NUMBER.exec(trimmed);
  if (!number) return undefined;
  let rest = trimmed.slice(number[0].length).trimStart();
  const lower = rest.toLowerCase();
  const suffix = words.compact.find(
    (candidate) =>
      lower.startsWith(candidate) &&
      (!/[\p{Lu}\p{Ll}]/u.test(candidate) ||
        !/\p{L}/u.test(lower.charAt(candidate.length))),
  );
  if (suffix) rest = rest.slice(suffix.length);
  rest = rest.replace(/^\+/, "").trim();
  if (!/^[\p{L}\p{M}][\p{L}\p{M} ]*$/u.test(rest)) return undefined;
  if (wordCount(rest) > COUNTED_MAX_WORDS) return undefined;
  return suffix ? "compact" : "plain";
}

const ROW_SEPARATOR = /\s[|·•›»]\s/u;
const ROW_LABEL_WORDS = 4;
const ROW_LONGEST_WORDS = 8;

function isLabelRow(trimmed: string) {
  const parts = trimmed.split(ROW_SEPARATOR);
  const words = parts.map(wordCount);
  return (
    parts.length > 1 &&
    Math.max(...words) <= ROW_LONGEST_WORDS &&
    words.reduce((sum, count) => sum + count, 0) / parts.length <=
      ROW_LABEL_WORDS
  );
}

const NOTE_MARK = /\[[^\][\s][^\][]{0,10}\]/gu;
const LABELED = /^[^\s:：]+(?: [^\s:：]+){0,2} ?[:：] ?(.+)$/u;

export function addsLittle(source: string, translation: string) {
  if (!/\p{L}/u.test(translation)) return true;
  const left: string[] = [];
  let copied = 0;
  for (const word of source.split(/\s+/).filter(Boolean)) {
    const core = word.replace(/^[\p{P}\p{S}]+|[\p{P}\p{S}]+$/gu, "");
    if (/\p{L}/u.test(core) && translation.includes(core)) copied++;
    else left.push(word);
  }
  return !!copied && LABELS_ONLY.test(left.join(" "));
}

const LABELS_ONLY =
  /^(?: ?(?:[^\s:：()（）]+(?: [^\s:：()（）]+){0,2} ?[:：]|[(（][^()（）]{1,30}[)）]))+$/u;

const SITE_NAME = /^[\p{L}\d-]+(\.[\p{L}\d-]+)*\.\p{L}{2,}$/u;

const NUMBER_WITH_LETTERS =
  /(?:(?<!\p{L})\p{L}{1,3})?\d[\d.,]*[°%‰′″]?(?:\p{L}{1,3}(?!\p{L}))?/gu;

function isNumber(trimmed: string, { units, compact }: LocaleWords) {
  if (!/\d/.test(trimmed)) return false;
  return trimmed
    .split(/\s+/)
    .flatMap(
      (token) =>
        token.replace(NUMBER_WITH_LETTERS, " ").match(/\p{L}+/gu) || [],
    )
    .every((word) => compact.includes(word.toLowerCase()) || units().has(word));
}

function isDate(trimmed: string, { relative, words }: LocaleWords) {
  const normalized = normalize(trimmed);
  if (relative.has(normalized)) return true;
  const parts = normalized.split(/[\s,./\-–—:]+/).filter(Boolean);
  return (
    parts.some((part) => part !== "#") &&
    parts.every((part) => isDatePart(part.replace(/\.$/, ""), words))
  );
}

function isDatePart(part: string, words: string[]) {
  if (part === "#" || words.includes(part)) return true;
  if (/[\p{Lu}\p{Ll}]/u.test(part)) return false;
  let rest = part;
  for (const word of words) rest = rest.split(word).join("");
  return /^#*$/.test(rest);
}
