import { MANUAL_BUILTIN_SKILLS } from "./builtin-skill-names";
import { BUILTIN_SKILLS } from "./builtin-skills";
import { SKILL_DESCRIPTION_MAX_CHARS, SKILL_LISTED_MAX } from "./config";
import { copySkill, normalizeSkillName } from "./skills";
import type { Skill, SkillInvokeMode, SkillSettings } from "./types";

export const SKILL_INVOKE_MODES: SkillInvokeMode[] = ["auto", "manual", "off"];
const DEFAULT_SKILL_INVOKE_MODE: SkillInvokeMode = "auto";

export function defaultSkillInvokeMode(builtinName?: string): SkillInvokeMode {
  return builtinName !== undefined &&
    MANUAL_BUILTIN_SKILLS.includes(normalizeSkillName(builtinName))
    ? "manual"
    : DEFAULT_SKILL_INVOKE_MODE;
}

type SkillSource = "builtin" | "override" | "user";

export type SkillEntry = {
  skill: Skill;
  source: SkillSource;
  invoke: SkillInvokeMode;
};

export function resolveSkillCatalog(
  userSkills: Skill[],
  settings: SkillSettings,
  builtins: Skill[] = BUILTIN_SKILLS,
): SkillEntry[] {
  const userByName = new Map(
    userSkills.map((skill) => [normalizeSkillName(skill.name), skill]),
  );
  const builtinNames = new Set(
    builtins.map((skill) => normalizeSkillName(skill.name)),
  );
  const entry = (skill: Skill, source: SkillSource): SkillEntry => ({
    skill,
    source,
    invoke: skillInvokeMode(
      settings,
      skill.id,
      source === "builtin" ? skill.name : undefined,
    ),
  });
  return [
    ...builtins.map((builtin) => {
      const override = userByName.get(normalizeSkillName(builtin.name));
      return override ? entry(override, "override") : entry(builtin, "builtin");
    }),
    ...userSkills
      .filter((skill) => !builtinNames.has(normalizeSkillName(skill.name)))
      .map((skill) => entry(skill, "user")),
  ];
}

export function skillInvokeMode(
  settings: SkillSettings,
  id: string,
  builtinName?: string,
): SkillInvokeMode {
  return settings[id]?.invoke || defaultSkillInvokeMode(builtinName);
}

export function normalizeSkillSettings(value: unknown): SkillSettings {
  if (!value || typeof value !== "object") return {};
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).flatMap(([id, item]) => {
      const invoke = (item as { invoke?: unknown } | null)?.invoke;
      return SKILL_INVOKE_MODES.includes(invoke as SkillInvokeMode)
        ? [[id, { invoke: invoke as SkillInvokeMode }]]
        : [];
    }),
  );
}

export function setSkillInvokeMode(
  settings: SkillSettings,
  id: string,
  invoke: SkillInvokeMode,
  builtinName?: string,
): SkillSettings {
  const next = { ...settings };
  if (invoke === defaultSkillInvokeMode(builtinName)) delete next[id];
  else next[id] = { invoke };
  return next;
}

export function availableSkills(entries: SkillEntry[]) {
  return entries
    .filter((entry) => entry.invoke !== "off")
    .map((entry) => entry.skill);
}

export function listedSkills(entries: SkillEntry[]) {
  return entries
    .filter((entry) => entry.invoke === "auto")
    .map((entry) => entry.skill);
}

export function findSkill(skills: Skill[], nameOrId: string) {
  const wanted = normalizeSkillName(nameOrId);
  return skills.find(
    (skill) =>
      skill.id === nameOrId || normalizeSkillName(skill.name) === wanted,
  );
}

export function customizeBuiltinSkill(builtin: Skill) {
  return copySkill(builtin);
}

export function inheritSkillSettings(
  settings: SkillSettings,
  fromId: string,
  toId: string,
  builtinName?: string,
) {
  return setSkillInvokeMode(
    settings,
    toId,
    skillInvokeMode(settings, fromId, builtinName),
  );
}

export function forgetSkillSettings(settings: SkillSettings, id: string) {
  if (!settings[id]) return settings;
  const next = { ...settings };
  delete next[id];
  return next;
}

export function listedSkillsOverLimit(entries: SkillEntry[]) {
  return listedSkills(entries).length > SKILL_LISTED_MAX;
}

export function skillListingLine(skill: Skill) {
  const description = skill.description.replace(/\s+/g, " ").trim();
  return `- ${skill.name}: ${
    description.length > SKILL_DESCRIPTION_MAX_CHARS
      ? `${description.slice(0, SKILL_DESCRIPTION_MAX_CHARS - 1).trimEnd()}…`
      : description
  }`;
}
