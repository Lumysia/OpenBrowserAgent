import { BUILTIN_SKILL_NAME } from "../builtin-skill-names";

export const fixSpelling = {
  name: BUILTIN_SKILL_NAME.fixSpelling,
  description:
    "Fix spelling, grammar and punctuation in a piece of text and change nothing else. Pinned to the smart bar for text fields.",
  body: `# Fix spelling

Fix spelling, grammar and punctuation in the text. Change nothing else: keep the wording, language, tone and line breaks. Return only the corrected text.
`,
};
