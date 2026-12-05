import assert from "node:assert/strict";
import test from "node:test";
import { createSystemPrompt } from "../src/background/system-prompt";
import { DEFAULT_AGENT } from "../src/shared/agents";

test("the system prompt asks with choices when a missing detail changes the result", () => {
  const system = createSystemPrompt({
    agent: DEFAULT_AGENT,
    skills: [],
    bridges: 0,
  });
  const rules = system.slice(
    system.indexOf("<rules>"),
    system.indexOf("</rules>"),
  );
  assert.match(
    rules,
    /missing detail would change what you do.*call ask with choices before starting/,
  );
  assert.match(rules, /pick a sensible default and say which one/);
  assert.match(rules, /Don't ask about minor preferences/);
  assert.match(
    rules,
    /don't end a reply with a question ask could have offered/,
  );
});

test("the system prompt asks for short progress notes between stages of a task", () => {
  const system = createSystemPrompt({
    agent: DEFAULT_AGENT,
    skills: [],
    bridges: 0,
  });
  const rules = system.slice(
    system.indexOf("<rules>"),
    system.indexOf("</rules>"),
  );
  assert.match(
    rules,
    /several stages, say in a sentence what you will do first/,
  );
  assert.match(rules, /between stages, what you found/);
  assert.match(rules, /full answer at the end/);
});

test("the system prompt does not steer the model towards extract", () => {
  const system = createSystemPrompt({
    agent: DEFAULT_AGENT,
    skills: [],
    bridges: 0,
  });
  assert.doesNotMatch(system, /extract/);
});

test("the system prompt asks for inline links to pages, from tool results or the visited list", () => {
  const system = createSystemPrompt({
    agent: DEFAULT_AGENT,
    skills: [],
    bridges: 0,
  });
  const line = system
    .split("\n")
    .find((item) => item.includes('source="visited"'));
  assert.equal(
    line,
    '- Never invent URLs or facts. When an answer relies on pages, link them inline as Markdown [title](url), with URLs from tool results or from read source="visited", which lists the pages opened or found in this chat. Workspace files, skills and the user\'s own messages are not pages to link.',
  );
  assert.doesNotMatch(system, /\[\[cite:|Cite as|<sources>/);
});

test("the system prompt does not count tool steps down for the model", () => {
  const system = createSystemPrompt({
    agent: DEFAULT_AGENT,
    skills: [],
    bridges: 0,
  });
  assert.doesNotMatch(system, /tool steps/);
});

test("the system prompt says to tell the user early what the tools can't do", () => {
  const system = createSystemPrompt({
    agent: DEFAULT_AGENT,
    skills: [],
    bridges: 0,
  });
  const rules = system.slice(
    system.indexOf("<rules>"),
    system.indexOf("</rules>"),
  );
  assert.match(
    rules,
    /If your tools can't do or see something the task needs, say so as soon as you know/,
  );
  assert.match(rules, /never imply you did or checked it/);
});
