import { BUILTIN_SKILL_ID_PREFIX } from "../shared/builtin-skills";
import { languageOf, type Messages } from "../shared/i18n";
import type { PickedSkill } from "../shared/types";
import { SKILL_MAX_CHARS } from "../shared/config";
import { formatNumber } from "../shared/format";

export function skillDisplay(skill: PickedSkill, t: Messages) {
  const texts: Record<string, { name: string; description: string }> =
    t.display.builtinSkills;
  const key = skill.id.startsWith(BUILTIN_SKILL_ID_PREFIX)
    ? skill.id.slice(BUILTIN_SKILL_ID_PREFIX.length)
    : "";
  const builtin = Object.hasOwn(texts, key) ? texts[key] : undefined;
  return {
    name: builtin?.name || skill.name || t.options.untitledSkill,
    description: builtin?.description ?? skill.description,
  };
}

export function skillTooLargeText(t: Messages) {
  return t.options.skillCheck.size.failed.replace(
    "{max}",
    formatNumber(languageOf(t), SKILL_MAX_CHARS),
  );
}
