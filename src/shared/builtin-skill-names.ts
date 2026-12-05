export const BUILTIN_SKILL_NAME = {
  explain: "explain",
  improveWriting: "improve-writing",
  fixSpelling: "fix-spelling",
  summarize: "summarize",
} as const;

export const MANUAL_BUILTIN_SKILLS: readonly string[] =
  Object.values(BUILTIN_SKILL_NAME);
