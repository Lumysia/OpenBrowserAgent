import { BUILTIN_SKILL_NAME } from "../../shared/builtin-skill-names";
import {
  SMART_BAR_ACTION,
  smartBarSkillAction,
  smartBarTranslationLanguage,
  type SmartBarGenerateAction,
} from "../../shared/smart-bar";
import { dictionarySpeech } from "../../shared/smart-bar-dictionary";
import {
  dominantLanguage,
  LANGUAGE_SAMPLE_CHARS,
  speechPieces,
  type DetectLanguage,
  type SpeechPiece,
} from "../../shared/speech-language";
import type { SmartBarOutput } from "./result-output";

const REPLY_LANGUAGE_ACTIONS: SmartBarGenerateAction[] = [
  smartBarSkillAction(BUILTIN_SKILL_NAME.explain),
  smartBarSkillAction(BUILTIN_SKILL_NAME.summarize),
];

export type ReadAloudInput = {
  action: SmartBarGenerateAction;
  source: string;
  output: Pick<SmartBarOutput, "entry" | "write">;
  languages: {
    source?: string;
    page?: string;
    reply: string;
    translate: string;
    ui: string;
  };
};

export function readSourcePieces(
  { source, languages }: ReadAloudInput,
  detect?: DetectLanguage,
): Promise<SpeechPiece[]> {
  return speechPieces(
    [{ text: source, hints: [languages.source, languages.page, languages.ui] }],
    detect,
  );
}

export async function readResultPieces(
  input: ReadAloudInput,
  detect?: DetectLanguage,
): Promise<SpeechPiece[]> {
  const { action, output, languages } = input;
  const hints = (known: string | undefined) => [
    known,
    languages.page,
    languages.ui,
  ];
  if (REPLY_LANGUAGE_ACTIONS.includes(action))
    return speechPieces(
      [{ text: output.write, hints: hints(languages.reply) }],
      detect,
    );
  const source = await sourceLanguage(input, detect);
  if (action !== SMART_BAR_ACTION.translate)
    return speechPieces([{ text: output.write, hints: hints(source) }], detect);
  const target = smartBarTranslationLanguage(languages.translate, source);
  return speechPieces(
    output.entry
      ? dictionarySpeech(output.entry, {
          source: hints(source),
          entry: hints(target),
        })
      : [{ text: output.write, hints: hints(target) }],
    detect,
  );
}

async function sourceLanguage(
  { source, languages }: ReadAloudInput,
  detect?: DetectLanguage,
) {
  if (languages.source) return languages.source;
  return dominantLanguage(
    await speechPieces(
      [
        {
          text: source.slice(0, LANGUAGE_SAMPLE_CHARS),
          hints: [languages.page, languages.ui],
        },
      ],
      detect,
    ),
  );
}
