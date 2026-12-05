import assert from "node:assert/strict";
import { test } from "node:test";
import { SKILL_NAME_MAX_LENGTH } from "../src/shared/config";
import { resolveSkillCatalog } from "../src/shared/skill-catalog";
import {
  copySkill,
  getSkillBody,
  getSkillMetadata,
  keepSkillMetadata,
  normalizeSkill,
  normalizeSkills,
  parseSkillFrontmatter,
  replaceSkillEntryFile,
  validateSkill,
  withSkillMetadata,
} from "../src/shared/skills";
import {
  buildRecordedSkill,
  DEMONSTRATION_PATH,
  guardSkillEdit,
  parseDraft,
  recordedSkillName,
} from "../src/shared/teach/skill-files";
import { buildTranscript } from "../src/shared/teach/transcript";
import type { TeachSession, TeachStep } from "../src/shared/teach/types";

const page = { title: "Timesheet", url: "https://hr.test/timesheet" };
const steps: TeachStep[] = [
  {
    id: "1",
    kind: "field",
    at: 1,
    page,
    target: {
      role: "textbox",
      name: "Email",
      label: "Email",
      tag: "input",
      container: "form Sign in",
    },
    field: { inputType: "email", length: 17, secret: false },
  },
  {
    id: "2",
    kind: "field",
    at: 2,
    page,
    target: { role: "textbox", name: "Password", tag: "input" },
    field: { inputType: "password", length: 9, secret: true, submitted: true },
    leadsTo: "https://hr.test/week/*",
  },
  {
    id: "3",
    kind: "choose",
    at: 3,
    page: { title: "Week", url: "https://hr.test/week/*" },
    target: { role: "combobox", name: "Project", tag: "select" },
    choice: "Apollo",
    varies: true,
  },
  {
    id: "4",
    kind: "click",
    at: 4,
    page: { title: "Week", url: "https://hr.test/week/*" },
    target: { role: "button", name: "Submit", tag: "button" },
    leadsTo: "https://hr.test/done",
  },
];

const session: TeachSession = {
  id: "s",
  tabId: 1,
  tabIds: [1],
  startedAt: Date.UTC(2026, 9, 19, 12),
  lastEventAt: 4,
  startUrl: "https://hr.test/timesheet",
  purpose: "Submit my weekly timesheet",
  varies: "the project",
  steps,
  state: "review",
  dropped: 0,
};

const MODEL_REPLY = `\`\`\`markdown
---
name: "Submit Weekly Timesheet"
description: "Submits the weekly timesheet on hr.test. Use when the user asks to submit or file their timesheet. Inputs: email, password (sensitive), project."
---

# Submit weekly timesheet

## Goal
Submit this week's timesheet.
\`\`\``;

test("the transcript withholds values and marks secrets and choices", () => {
  const transcript = buildTranscript(session);
  assert.match(transcript, /«value withheld: field 'Email'»/);
  assert.match(transcript, /«secret value withheld: field 'Password'/);
  assert.match(transcript, /1\. Type into textbox "Email".*in form Sign in/);
  assert.match(
    transcript,
    /then press Enter → the page changes to https:\/\/hr\.test\/week\/\*/,
  );
  assert.match(
    transcript,
    /3\. Choose "Apollo" in combobox "Project".*changes each time/,
  );
  assert.match(
    transcript,
    /What it is for \(the user's words\): Submit my weekly timesheet/,
  );
  assert.match(
    transcript,
    /^On page "Week" \(https:\/\/hr\.test\/week\/\*\):$/m,
  );
});

test("skill names follow the Agent Skills rules and are made unique", () => {
  assert.equal(
    recordedSkillName("Submit Weekly Timesheet!", []),
    "submit-weekly-timesheet",
  );
  assert.equal(
    recordedSkillName("submit-weekly-timesheet", ["submit-weekly-timesheet"]),
    "submit-weekly-timesheet-2",
  );
  assert.equal(
    recordedSkillName("submit-weekly-timesheet", [
      "submit-weekly-timesheet",
      "submit-weekly-timesheet-2",
    ]),
    "submit-weekly-timesheet-3",
  );
  assert.equal(recordedSkillName("!!!", []), "recorded-task");
  const long =
    "export-the-monthly-sales-report-from-the-shop-admin-dashboard-as-csv";
  const named = recordedSkillName(long, []);
  assert.ok(named.length <= SKILL_NAME_MAX_LENGTH);
  assert.doesNotMatch(named, /^-|-$|--/);
  const second = recordedSkillName(long, [named]);
  assert.ok(second.length <= SKILL_NAME_MAX_LENGTH);
  assert.match(second, /-2$/);
  assert.doesNotMatch(second, /--/);
});

test("a recorded skill is a SKILL.md plus a value-free demonstration file", () => {
  const draft = parseDraft(MODEL_REPLY);
  assert.equal(draft.name, "submit-weekly-timesheet");
  const skill = buildRecordedSkill({
    session,
    draft,
    existingNames: ["fill-form"],
    now: 5,
  });
  assert.deepEqual(
    skill.files.map((file) => file.path),
    ["SKILL.md", DEMONSTRATION_PATH],
  );
  assert.deepEqual(getSkillMetadata(skill), {
    source: "demonstration",
    origin: "https://hr.test",
    recordedAt: "2026-10-19T12:00:00.000Z",
  });
  assert.match(getSkillBody(skill), /references\/demonstration\.json/);
  const demonstration = JSON.parse(skill.files[1].content);
  assert.equal(demonstration.steps.length, 4);
  assert.deepEqual(
    demonstration.inputs.map(
      (item: { label: string; sensitive: boolean }) =>
        `${item.label}:${item.sensitive}`,
    ),
    ["Email:false", "Password:true", "Project:false"],
  );
  assert.equal(demonstration.steps[0].id, undefined);
  assert.equal(demonstration.steps[1].field.sensitive, true);
});

test("a stored recorded skill reads back in the current reader", () => {
  const skill = buildRecordedSkill({
    session,
    draft: parseDraft(MODEL_REPLY),
    existingNames: [],
  });
  const [stored] = normalizeSkills(JSON.parse(JSON.stringify([skill])));
  assert.equal(stored.name, "submit-weekly-timesheet");
  assert.deepEqual(parseSkillFrontmatter(stored.files[0].content), {
    name: "submit-weekly-timesheet",
    description: skill.description,
  });
  assert.equal(stored.files[1].kind, "text");
  assert.ok(validateSkill(stored).every((check) => check.ok));
  const [entry] = resolveSkillCatalog([stored], {}, []);
  assert.equal(entry.source, "user");
});

test("a recording is saved without a status and the agent may use it on its own", () => {
  const skill = buildRecordedSkill({
    session,
    draft: parseDraft(MODEL_REPLY),
    existingNames: [],
  });
  assert.equal(getSkillMetadata(skill).status, undefined);
  const [entry] = resolveSkillCatalog([skill], {}, []);
  assert.equal(entry.invoke, "auto");
});

test("a skill recorded before keeps its status line, which nothing reads or changes", () => {
  const recorded = buildRecordedSkill({
    session,
    draft: parseDraft(MODEL_REPLY),
    existingNames: [],
  });
  const earlier = withSkillMetadata(recorded, { status: "verified" }, 1);
  assert.equal(getSkillMetadata(earlier).status, "verified");
  const edited = normalizeSkill({
    ...earlier,
    files: replaceSkillEntryFile(earlier, earlier.name, "Changed", "Body"),
  });
  const guarded = guardSkillEdit(earlier, edited);
  assert.equal(getSkillMetadata(guarded).status, "verified");
  assert.equal(getSkillMetadata(guarded).source, "demonstration");
  assert.equal(getSkillBody(guarded), "Body");
  assert.equal(copySkill(earlier).files[0].content.includes("verified"), true);
  const rewritten = keepSkillMetadata(
    earlier.files[0].content,
    '---\nname: "x"\ndescription: "y"\n---\n\nNew body',
  );
  assert.match(rewritten, /status: "verified"/);
  const [entry] = resolveSkillCatalog([earlier], {}, []);
  assert.equal(entry.invoke, "auto");
});

test("editing metadata cannot make a skill look recorded or hide that it was", () => {
  const recorded = buildRecordedSkill({
    session,
    draft: parseDraft(MODEL_REPLY),
    existingNames: [],
  });
  const forged = withSkillMetadata(recorded, { source: "other" }, 1);
  assert.equal(
    getSkillMetadata(guardSkillEdit(recorded, forged)).source,
    "demonstration",
  );
});
