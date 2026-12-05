import { BUILTIN_SKILL_NAME } from "../builtin-skill-names";

export const explain = {
  name: BUILTIN_SKILL_NAME.explain,
  description:
    "Explain a piece of text so that a non-expert understands it. Pinned to the smart bar; run it on selected text.",
  body: `# Explain

Explain the text so that a non-expert understands it. Be brief: one short paragraph, or a few short points.
`,
};
