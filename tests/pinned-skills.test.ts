import assert from "node:assert/strict";
import test from "node:test";
import { BUILTIN_SKILLS } from "../src/shared/builtin-skills";
import { PINNED_SKILLS_MAX_PER_SURFACE } from "../src/shared/config";
import { mergePreferences } from "../src/shared/default-preferences";
import { getMessages } from "../src/shared/i18n";
import {
  effectivePins,
  normalizePinnedSkills,
  pinSkill,
  resolvePinnedSkills,
  unpinSkill,
  withPins,
} from "../src/shared/pinned-skills";
import {
  customizeBuiltinSkill,
  inheritSkillSettings,
  listedSkills,
  resolveSkillCatalog,
  setSkillInvokeMode,
  skillInvokeMode,
} from "../src/shared/skill-catalog";
import {
  DEFAULT_SMART_BAR_SETTINGS,
  smartBarItems,
} from "../src/shared/smart-bar";
import { createSkillPackage } from "../src/shared/skills";
import type { Preferences } from "../src/shared/types";
import stored from "./fixtures/preferences-customized-bar-0.4.0-alpha.3.json" with { type: "json" };

const t = getMessages("en-US");

test("with nothing stored, the pins are the defaults: Explain, the two writing skills, Summarize", () => {
  assert.deepEqual(effectivePins(mergePreferences({})), {
    smartBar: ["explain"],
    smartBarEdit: ["improve-writing", "fix-spelling"],
    contextMenu: ["summarize"],
    suggestions: ["summarize"],
  });
});

test("a 0.4.0-alpha.3 settings file with switched-off actions keeps them unpinned", () => {
  const pins = effectivePins(mergePreferences(stored as Partial<Preferences>));
  assert.deepEqual(pins, {
    smartBar: [],
    smartBarEdit: ["improve-writing"],
    contextMenu: [],
    suggestions: ["summarize"],
  });
});

test("Summarize stays pinned in the menu while either of its old items was on", () => {
  const pinned = (disabledItems: string[]) =>
    effectivePins({
      contextMenu: { enabled: true, disabledItems: disabledItems as never },
    }).contextMenu;
  assert.deepEqual(pinned(["summarizePage"]), ["summarize"]);
  assert.deepEqual(pinned(["summarizeLink"]), ["summarize"]);
  assert.deepEqual(pinned(["summarizePage", "summarizeLink"]), []);
});

test("stored pins win over the old lists and are cleaned", () => {
  const names = Array.from({ length: 9 }, (_, index) => `Skill ${index}`);
  const pins = effectivePins({
    ...mergePreferences(stored as Partial<Preferences>),
    pinnedSkills: {
      smartBar: ["Explain", "explain", "", 7 as never, ...names],
      smartBarEdit: "nope" as never,
    } as never,
  });
  assert.equal(pins.smartBar.length, PINNED_SKILLS_MAX_PER_SURFACE);
  assert.deepEqual(pins.smartBar.slice(0, 2), ["explain", "skill-0"]);
  assert.deepEqual(pins.smartBarEdit, []);
  assert.deepEqual(pins.contextMenu, []);
  assert.equal(normalizePinnedSkills(undefined), undefined);
});

test("changing one list stores all four, the others as they were", () => {
  const changed = withPins(mergePreferences({}), "contextMenu", ["a", "b"]);
  assert.deepEqual(changed.pinnedSkills, {
    smartBar: ["explain"],
    smartBarEdit: ["improve-writing", "fix-spelling"],
    contextMenu: ["a", "b"],
    suggestions: ["summarize"],
  });
  assert.deepEqual(pinSkill(["a"], "My Skill"), ["a", "my-skill"]);
  assert.deepEqual(pinSkill(["a"], "a"), ["a"]);
  assert.deepEqual(unpinSkill(["a", "b"], "A"), ["b"]);
  const full = Array.from(
    { length: PINNED_SKILLS_MAX_PER_SURFACE },
    (_, index) => `s${index}`,
  );
  assert.deepEqual(pinSkill(full, "extra"), full);
});

test("the built-in text skills are manual by default, so the agent's skill list stays short", () => {
  const entries = resolveSkillCatalog([], {});
  const named = (name: string) =>
    entries.find((entry) => entry.skill.name === name);
  for (const name of [
    "explain",
    "improve-writing",
    "fix-spelling",
    "summarize",
  ])
    assert.equal(named(name)?.invoke, "manual", name);
  assert.equal(named("fill-form")?.invoke, "auto");
  assert.ok(!listedSkills(entries).some((skill) => skill.name === "explain"));
  const explain = BUILTIN_SKILLS.find((skill) => skill.name === "explain")!;
  const auto = setSkillInvokeMode({}, explain.id, "auto", explain.name);
  assert.equal(skillInvokeMode(auto, explain.id, explain.name), "auto");
  assert.deepEqual(
    setSkillInvokeMode(auto, explain.id, "manual", "explain"),
    {},
  );
});

test("a skill of the user's that already had a built-in's name keeps its mode, and a customized copy keeps Manual", () => {
  const mine = createSkillPackage({ name: "explain" });
  const [theirs] = resolveSkillCatalog([mine], {}).filter(
    (entry) => entry.skill.name === "explain",
  );
  assert.equal(theirs.source, "override");
  assert.equal(theirs.invoke, "auto");
  const builtin = BUILTIN_SKILLS.find((skill) => skill.name === "explain")!;
  const copy = { ...customizeBuiltinSkill(builtin), id: "copy" };
  const settings = inheritSkillSettings({}, builtin.id, copy.id, builtin.name);
  assert.deepEqual(settings, { copy: { invoke: "manual" } });
  const [kept] = resolveSkillCatalog([copy], settings).filter(
    (entry) => entry.skill.name === "explain",
  );
  assert.equal(kept.invoke, "manual");
  assert.ok(
    !listedSkills(resolveSkillCatalog([copy], settings)).includes(copy),
  );
});

test("pins resolve to available skills with localized titles; a customized copy keeps the pin", () => {
  const mine = createSkillPackage({ name: "reply-kindly" });
  const customized = {
    ...createSkillPackage({ name: "explain" }),
    id: "mine-explain",
  };
  const entries = resolveSkillCatalog([mine, customized], {
    [mine.id]: { invoke: "off" },
  });
  const pinned = resolvePinnedSkills(
    ["explain", "reply-kindly", "gone"],
    entries,
    getMessages("de-DE"),
  );
  assert.deepEqual(
    pinned.map(({ name, title, skill }) => [name, title, skill.id]),
    [["explain", "Erklären", "mine-explain"]],
  );
  const on = resolvePinnedSkills(
    ["reply-kindly"],
    resolveSkillCatalog([mine], {}),
    t,
  );
  assert.deepEqual(
    on.map((item) => item.title),
    ["reply-kindly"],
  );
});

test("the toolbar lists Ask first and the pinned skills before Translate on a page, and skills first in a text field", () => {
  const skills = [{ name: "explain", title: "Explain" }];
  const names = (editable: boolean) =>
    smartBarItems(DEFAULT_SMART_BAR_SETTINGS, skills, editable).map((item) =>
      "skill" in item ? `skill:${item.skill}` : item.action,
    );
  assert.deepEqual(names(false), [
    "ask",
    "skill:explain",
    "translate",
    "search",
    "copy",
  ]);
  assert.deepEqual(names(true), ["skill:explain", "translate", "ask"]);
  assert.deepEqual(
    smartBarItems(
      { ...DEFAULT_SMART_BAR_SETTINGS, disabledPageActions: ["copy", "ask"] },
      [],
      false,
    ),
    [{ action: "translate" }, { action: "search" }],
  );
});
