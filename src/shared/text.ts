export function compact(value: string | null | undefined) {
  return (value || "").replace(/\s+/g, " ").trim();
}

export function queryPattern(query: string) {
  const regex = query.match(/^\/(.+)\/([a-z]*)$/s);
  if (regex) return new RegExp(regex[1], `${regex[2].replace("g", "")}g`);
  const words = compact(query)
    .split(" ")
    .map((word) => word.replace(/[.*+?^${}()|[\]\\/-]/g, "\\$&"));
  return new RegExp(words.join("\\s+"), "gi");
}

let words: Intl.Segmenter | undefined;

export function wordCount(text: string) {
  if (typeof Intl.Segmenter !== "function")
    return text.split(/\s+/).filter(Boolean).length;
  words ??= new Intl.Segmenter(undefined, { granularity: "word" });
  let count = 0;
  for (const segment of words.segment(text)) if (segment.isWordLike) count++;
  return count;
}

const QUESTION_END =
  /[?\u055E\u061F\u1367\u1945\u2047-\u2049\u2E2E\uA60F\uFE56\uFF1F][\p{Pe}\p{Pf}"']*$/u;

export function isQuestion(text: string) {
  return QUESTION_END.test(text.trim());
}

const SENTENCE_MIN_WORDS = 6;
const STATEMENT_MIN_WORDS = 3;
const SENTENCE_END = /(?<![.\u2026])\p{Sentence_Terminal}[\p{Pe}\p{Pf}"']*$/u;
const ABBREVIATION_END = /(?:^|\s)\p{Lu}\p{L}{0,2}\.$/u;

export function readsAsSentence(text: string) {
  const trimmed = compact(text);
  if (!trimmed) return false;
  if (isQuestion(trimmed)) return true;
  const words = wordCount(trimmed);
  if (words >= SENTENCE_MIN_WORDS) return true;
  return (
    words >= STATEMENT_MIN_WORDS &&
    SENTENCE_END.test(trimmed) &&
    !ABBREVIATION_END.test(trimmed)
  );
}

export function formatMessage(
  template: string,
  values: Record<string, string | number>,
) {
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    name in values ? String(values[name]) : placeholder,
  );
}
