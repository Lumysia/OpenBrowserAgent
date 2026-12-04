import {
  interpolateSkillVariables,
  normalizeSkillName,
  toPickedSkill,
} from "../../src/shared/skills";
import type { PickedSkill } from "../../src/shared/types";

export function toggleSkill(skills: PickedSkill[], skill: PickedSkill) {
  return skills.some((item) => item.id === skill.id)
    ? skills.filter((item) => item.id !== skill.id)
    : [...skills, toPickedSkill(skill)];
}

export function addSkill(skills: PickedSkill[], skill: PickedSkill) {
  return skills.some((item) => item.id === skill.id)
    ? skills
    : [...skills, toPickedSkill(skill)];
}

export function slashSkillQuery(input: string) {
  return input.match(/^\/([^\s/]*)$/)?.[1];
}

export function filterSkills<T extends PickedSkill>(
  skills: T[],
  query: string,
  display: (skill: T) => Pick<PickedSkill, "name" | "description"> = (skill) =>
    skill,
) {
  const wanted = query.toLowerCase();
  if (!wanted) return skills;
  const rank = (skill: T) => {
    const shown = display(skill);
    const names = [skill.name, shown.name].map((name) => name.toLowerCase());
    if (names.some((name) => name.startsWith(wanted))) return 0;
    if (names.some((name) => name.includes(wanted))) return 1;
    return [skill.description, shown.description].some((text) =>
      text.toLowerCase().includes(wanted),
    )
      ? 2
      : -1;
  };
  return skills
    .map((skill) => ({ skill, rank: rank(skill) }))
    .filter((item) => item.rank >= 0)
    .sort((a, b) => a.rank - b.rank)
    .map((item) => item.skill);
}

export function takeSlashSkill<T extends PickedSkill>(
  input: string,
  skills: T[],
) {
  const match = input.match(/^\/([^\s/]+)(?:\s+([\s\S]*))?$/);
  if (!match) return undefined;
  const name = normalizeSkillName(match[1]);
  const skill = skills.find((item) => normalizeSkillName(item.name) === name);
  return skill ? { skill, rest: (match[2] || "").trim() } : undefined;
}

export function messageToSend<T extends PickedSkill>(
  content: string,
  skills: T[],
  source: "typed" | "resend" | "request",
) {
  const trimmed = content.trim();
  if (source === "request") return { slash: undefined, text: trimmed };
  const slash =
    source === "typed" ? takeSlashSkill(trimmed, skills) : undefined;
  return { slash, text: interpolateSkillVariables(slash?.rest ?? trimmed) };
}
