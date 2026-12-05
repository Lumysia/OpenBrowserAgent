import { BUILTIN_SKILL_NAME } from "../builtin-skill-names";

export const summarize = {
  name: BUILTIN_SKILL_NAME.summarize,
  description:
    "Summarize a page, a linked page or a piece of selected text. Pinned to the right-click menu.",
  body: `# Summarize

Summarize what the user points at: the page they are viewing, a linked page, or the text they selected. Read it first. Start with one or two sentences on what it is about, then give the key points as a short list.
`,
};
