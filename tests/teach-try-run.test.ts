import assert from "node:assert/strict";
import { test } from "node:test";
import { toolLabel } from "../entrypoints/sidepanel/tool-part-detail";
import { getMessages } from "../src/shared/i18n";
import { TOOL_NAME } from "../src/shared/tool-names";
import {
  confirmsSubmit,
  tryRunInstruction,
  tryRunOf,
  withConfirmSubmitOptions,
} from "../src/shared/teach/try-run";
import type { ChatMessage } from "../src/shared/types";
import { UI_LANGUAGES } from "../src/shared/ui-languages";

const message = (metadata: Record<string, unknown>) =>
  ({ id: "m", role: "user", parts: [], metadata }) as unknown as ChatMessage;

test("a try-out is read from the tryRun metadata alone", () => {
  assert.deepEqual(tryRunOf(message({ tryRun: { skillId: "s1" } })), {
    skillId: "s1",
  });
  assert.equal(tryRunOf(message({ skillCheck: { skillId: "s1" } })), undefined);
  assert.equal(tryRunOf(message({ tryRun: { skillId: "" } })), undefined);
  assert.equal(tryRunOf(message({ tryRun: { skillId: 3 } })), undefined);
  assert.equal(tryRunOf(undefined), undefined);
});

test("the try-out instruction names the skill and the tab and points at the submit guard", () => {
  const text = tryRunInstruction({
    name: "submit-timesheet",
    tabId: 42,
    replyLanguage: "de-DE",
  });
  assert.match(text, /Try the recorded skill "submit-timesheet"/);
  assert.match(text, /tab 42/);
  assert.ok(text.includes(`${TOOL_NAME.act} refuses a step that submits`));
  assert.ok(!text.includes("skillCheck"));
  assert.match(text, /Reply in German/);
});

test("a submit question offers only Submit and Don't submit, and only Submit confirms", () => {
  for (const { code } of UI_LANGUAGES) {
    const t = getMessages(code);
    const question = withConfirmSubmitOptions(
      {
        question: "Create the account?",
        options: [{ label: "Sure", description: "" }],
        multiple: true,
        custom: true,
        confirmSubmit: "e7",
      },
      t,
    );
    assert.deepEqual(
      question.options.map((option) => option.label),
      [t.teach.tryNow.submit, t.teach.tryNow.dontSubmit],
    );
    assert.equal(question.custom, false);
    assert.equal(question.multiple, false);
    assert.equal(confirmsSubmit([t.teach.tryNow.submit], t), true);
    assert.equal(confirmsSubmit([t.teach.tryNow.dontSubmit], t), false);
    assert.equal(
      confirmsSubmit([t.teach.tryNow.submit, t.teach.tryNow.dontSubmit], t),
      false,
    );
  }
  const plain = { question: "Which?", options: [] };
  assert.equal(withConfirmSubmitOptions(plain, getMessages("en-US")), plain);
});

test("a chat from before keeps a readable label for the removed skillCheck tool in every language", () => {
  for (const { code } of UI_LANGUAGES) {
    const t = getMessages(code);
    assert.notEqual(toolLabel("skillCheck", t), "skillCheck", code);
    assert.notEqual(toolLabel("skillCheck", t, false), "skillCheck", code);
  }
});
