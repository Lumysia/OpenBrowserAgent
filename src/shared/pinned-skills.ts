import { BUILTIN_SKILL_NAME } from "./builtin-skill-names";
import { PINNED_SKILLS_MAX_PER_SURFACE } from "./config";
import {
  CONTEXT_MENU_ITEM,
  normalizeContextMenuSettings,
} from "./context-menu";
import type { Messages } from "./i18n";
import { availableSkills, type SkillEntry } from "./skill-catalog";
import { normalizeSkillName } from "./skills";
import { normalizeSmartBarSettings, SMART_BAR_ACTION } from "./smart-bar";
import type { Preferences, Skill } from "./types";

export const PIN_SURFACE = {
  smartBar: "smartBar",
  smartBarEdit: "smartBarEdit",
  contextMenu: "contextMenu",
  suggestions: "suggestions",
} as const;

export type PinSurface = (typeof PIN_SURFACE)[keyof typeof PIN_SURFACE];

export type PinnedSkills = Record<PinSurface, string[]>;

export type PinnedSkill = { name: string; title: string; skill: Skill };

const SURFACES = Object.values(PIN_SURFACE);

export function normalizePinnedSkills(
  value: unknown,
): PinnedSkills | undefined {
  if (!value || typeof value !== "object") return undefined;
  const stored = value as Partial<Record<PinSurface, unknown>>;
  return Object.fromEntries(
    SURFACES.map((surface) => [surface, pinList(stored[surface])]),
  ) as PinnedSkills;
}

function pinList(value: unknown) {
  if (!Array.isArray(value)) return [];
  const names = value.flatMap((item) =>
    typeof item === "string" && normalizeSkillName(item)
      ? [normalizeSkillName(item)]
      : [],
  );
  return [...new Set(names)].slice(0, PINNED_SKILLS_MAX_PER_SURFACE);
}

function legacyPins(
  preferences: Pick<Preferences, "smartBar" | "contextMenu">,
): PinnedSkills {
  const bar = normalizeSmartBarSettings(preferences.smartBar);
  const menu = normalizeContextMenuSettings(preferences.contextMenu);
  const keep = (name: string, hidden: boolean) => (hidden ? [] : [name]);
  return {
    smartBar: keep(
      BUILTIN_SKILL_NAME.explain,
      bar.disabledPageActions.includes(SMART_BAR_ACTION.explain),
    ),
    smartBarEdit: [
      ...keep(
        BUILTIN_SKILL_NAME.improveWriting,
        bar.disabledEditActions.includes(SMART_BAR_ACTION.improve),
      ),
      ...keep(
        BUILTIN_SKILL_NAME.fixSpelling,
        bar.disabledEditActions.includes(SMART_BAR_ACTION.fixGrammar),
      ),
    ],
    contextMenu: keep(
      BUILTIN_SKILL_NAME.summarize,
      menu.disabledItems.includes(CONTEXT_MENU_ITEM.summarizePage) &&
        menu.disabledItems.includes(CONTEXT_MENU_ITEM.summarizeLink),
    ),
    suggestions: [BUILTIN_SKILL_NAME.summarize],
  };
}

export function effectivePins(
  preferences: Pick<Preferences, "pinnedSkills" | "smartBar" | "contextMenu">,
): PinnedSkills {
  return (
    normalizePinnedSkills(preferences.pinnedSkills) ?? legacyPins(preferences)
  );
}

export function withPins(
  preferences: Preferences,
  surface: PinSurface,
  names: string[],
): Preferences {
  return {
    ...preferences,
    pinnedSkills: normalizePinnedSkills({
      ...effectivePins(preferences),
      [surface]: names,
    }),
  };
}

export function pinSkill(names: string[], name: string) {
  const wanted = normalizeSkillName(name);
  return !wanted ||
    names.includes(wanted) ||
    names.length >= PINNED_SKILLS_MAX_PER_SURFACE
    ? names
    : [...names, wanted];
}

export function unpinSkill(names: string[], name: string) {
  const wanted = normalizeSkillName(name);
  return names.filter((item) => item !== wanted);
}

export function pinnedSkillTitle(skill: Skill, t: Messages) {
  const texts: Record<string, { name: string }> = t.display.builtinSkills;
  const name = normalizeSkillName(skill.name);
  return Object.hasOwn(texts, name) ? texts[name].name : skill.name;
}

export function resolvePinnedSkills(
  names: string[],
  entries: SkillEntry[],
  t: Messages,
): PinnedSkill[] {
  const byName = new Map(
    availableSkills(entries).map((skill) => [
      normalizeSkillName(skill.name),
      skill,
    ]),
  );
  return names.flatMap((name) => {
    const skill = byName.get(name);
    return skill ? [{ name, title: pinnedSkillTitle(skill, t), skill }] : [];
  });
}
