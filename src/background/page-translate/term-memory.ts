import { nameRuns } from "../../shared/page-translate/names";
import { plainText } from "../../shared/page-translate/placeholders";

export type TermExample = { source: string; translation: string };

export const TERM_MEMORY_NAMES = 300;
export const TERM_EXAMPLES_MAX = 8;
const TERM_EXAMPLES_MAX_CHARS = 1_500;
const EXAMPLE_MAX_CHARS = 300;

const RUN_MAX_WORDS = 6;

function namesIn(text: string) {
  const names = new Set<string>();
  for (const run of nameRuns(text)) {
    const words = run.split(" ").slice(0, RUN_MAX_WORDS);
    if (words.length === 1) names.add(run);
    for (let start = 0; start < words.length - 1; start++)
      for (let end = start + 2; end <= words.length; end++)
        names.add(words.slice(start, end).join(" "));
  }
  return names;
}

export function createTermMemory() {
  const names = new Map<string, TermExample>();
  return {
    remember(source: string, translation: string) {
      const example = {
        source: plainText(source),
        translation: plainText(translation),
      };
      if (
        !example.translation ||
        example.translation === example.source ||
        example.source.length > EXAMPLE_MAX_CHARS
      )
        return;
      for (const name of namesIn(example.source)) {
        if (names.has(name)) continue;
        names.set(name, example);
        if (names.size > TERM_MEMORY_NAMES)
          names.delete(names.keys().next().value as string);
      }
    },
    examples(sources: string[]): TermExample[] {
      const texts = new Set(sources.map(plainText));
      const found = new Set<TermExample>();
      let chars = 0;
      for (const source of texts)
        for (const name of namesIn(source)) {
          const example = names.get(name);
          if (!example || found.has(example) || texts.has(example.source))
            continue;
          const size = example.source.length + example.translation.length;
          if (
            found.size >= TERM_EXAMPLES_MAX ||
            chars + size > TERM_EXAMPLES_MAX_CHARS
          )
            return [...found];
          found.add(example);
          chars += size;
        }
      return [...found];
    },
  };
}

export type TermMemory = ReturnType<typeof createTermMemory>;
