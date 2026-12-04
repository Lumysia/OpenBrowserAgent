const CAPITALIZED = /^[\p{Lu}\p{Lt}][\p{L}\p{M}\d'’.-]*$/u;
const JOINING = /^\p{Ll}{1,3}$/u;
const ABBREVIATION = /^\p{L}{1,3}\.$/u;
const NAME_MAX_WORDS = 4;

export function isNameLike(text: string) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return false;
  let capitalized = 0;
  for (const [index, word] of words.entries()) {
    if (/[.]$/.test(word) && !ABBREVIATION.test(word)) return false;
    if (/[,;:!?]$/.test(word)) return false;
    if (CAPITALIZED.test(word)) capitalized++;
    else if (
      !JOINING.test(word) ||
      index === 0 ||
      index === words.length - 1 ||
      !CAPITALIZED.test(words[index - 1])
    )
      return false;
  }
  return capitalized > 0 && capitalized <= NAME_MAX_WORDS;
}

export function isNameList(text: string) {
  const parts = text.split(/\s*[,&;·•|/]\s*/u).filter((part) => part.trim());
  if (parts.length > 1)
    parts.push(...parts.pop()!.split(/\s+\p{Ll}{1,3}\s+(?=[\p{Lu}\p{Lt}])/u));
  return parts.length > 0 && parts.every(isNameLike);
}

export function nameRuns(text: string) {
  const runs = new Set<string>();
  let run: string[] = [];
  let runStartsSentence = false;
  let sentenceStart = true;
  const flush = () => {
    if (run.length >= 2 || (run.length === 1 && !runStartsSentence))
      runs.add(run.join(" "));
    run = [];
  };
  for (const token of text.split(/\s+/)) {
    if (!token) continue;
    const core = token.replace(/^[^\p{L}\d]+|[^\p{L}\d]+$/gu, "");
    const abbreviation = ABBREVIATION.test(`${core}.`) && /\.$/.test(token);
    const word = abbreviation ? `${core}.` : core;
    if (word && CAPITALIZED.test(word)) {
      if (!run.length) runStartsSentence = sentenceStart;
      run.push(word);
    } else flush();
    if (/[,;:!?)"”’]$/u.test(token) || (/\.$/.test(token) && !abbreviation))
      flush();
    sentenceStart = /[.!?:]["”’)]?$/u.test(token) && !abbreviation;
  }
  flush();
  return [...runs].filter((name) => /\p{L}{2}/u.test(name));
}
