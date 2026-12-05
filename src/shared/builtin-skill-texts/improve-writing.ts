import { BUILTIN_SKILL_NAME } from "../builtin-skill-names";

export const improveWriting = {
  name: BUILTIN_SKILL_NAME.improveWriting,
  description:
    "Improve the writing of a piece of text: clearer, more fluent, mistakes fixed, same meaning. Pinned to the smart bar for text fields.",
  body: `# Improve writing

Improve the writing of the text: make it clearer and more fluent and fix mistakes, keeping its meaning, language, tone, approximate length and line breaks. Return only the improved text.
`,
};
