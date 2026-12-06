import assert from "node:assert/strict";
import { test } from "node:test";
import type { AgentMessage } from "@earendil-works/pi-agent-core";
import { createContextEngine } from "../src/background/context/engine";
import { contextLimits } from "../src/background/context/policy";
import { assistantMessage } from "../src/background/pi-provider";
import { memoryArtifacts } from "./pi-runtime-helpers";
import {
  handleIn,
  model,
  page,
  resultText,
  run,
} from "./context-engine-fixture";

test("an oversized output is capped at the source and fully readable by handle", async () => {
  const { turn, read } = run();
  const original = page(1, 60_000);
  const shown = await turn(original);
  assert.ok(shown.length < 20_000);
  const handle = handleIn(shown);
  assert.ok(handle, "the preview names a handle");
  let text = "";
  for (let offset = 0; offset < original.length;) {
    const slice = await read(handle, offset);
    const body = slice.slice(slice.indexOf("\n") + 1);
    text += body;
    offset += body.length;
  }
  assert.equal(text, original);
});

test("a long sub-agent answer is capped with a handle and stays readable in full", async () => {
  const { turn, read } = run();
  const answer = page(5, 60_000);
  const shown = await turn(
    `Sub-agent "Research" (Browse) finished.\n${answer}`,
    { task: "research" },
    "",
    "subAgent",
  );
  assert.ok(shown.length < 20_000);
  assert.match(shown, /Output truncated/);
  const handle = handleIn(shown);
  assert.ok(handle, "the preview names a handle");
  const stored = await read(handle);
  assert.ok(stored.includes(answer.slice(0, 200)));
});

test("the newest results are never masked and masked results stay retrievable", async () => {
  const { engine, messages, turn, read } = run();
  for (let index = 0; index < 8; index++) await turn(page(index));
  const view = await engine.transform(messages);
  const results = view.filter((message) => message.role === "toolResult");
  assert.equal(resultText(results.at(-1)), page(7));
  const masked = results.filter((message) =>
    resultText(message).startsWith("[Older output masked"),
  );
  assert.ok(masked.length > 0, "older outputs were masked");
  const handle = handleIn(resultText(masked[0]));
  const stored = await read(handle);
  assert.ok(stored.endsWith(page(0).slice(0, 17_000)));
});

async function replayedRun() {
  const { engine, messages, turn } = run();
  for (const id of ["call-old-1", "call-old-2"]) {
    const text = `Tab 7: Messenger ${id}\n${page(9, 8_000)}`;
    engine.restoreToolOutput({
      toolCallId: id,
      toolName: "snapshot",
      input: { tabId: 7 },
      text,
    });
    messages.push(
      {
        ...assistantMessage(model),
        content: [
          { type: "toolCall", id, name: "snapshot", arguments: { tabId: 7 } },
        ],
      },
      {
        role: "toolResult",
        toolCallId: id,
        toolName: "snapshot",
        content: [{ type: "text", text }],
        isError: false,
        timestamp: 0,
      },
    );
  }
  for (let index = 0; index < 6; index++) await turn(page(index));
  const view = await engine.transform(messages);
  return view
    .filter((message) => message.role === "toolResult")
    .map(resultText)
    .filter((text) => text.startsWith("[Older output masked"));
}

test("outputs replayed from earlier turns are masked like this run's, with the first line as a gist", async () => {
  const masked = await replayedRun();
  assert.ok(masked.length >= 2);
  assert.match(masked[0], /Tab 7: Messenger call-old-1/);
  assert.match(masked[0], /the full output is "art-[0-9a-f]{8}"/);
});

test("a replayed output is masked to the same stub in every run, so the request prefix holds between turns", async () => {
  assert.deepEqual(await replayedRun(), await replayedRun());
});

test("an output is masked to the same stub live and when a later run replays it", async () => {
  const cases = [
    { name: "plain", text: page(1, 9_000), shown: undefined, note: "" },
    {
      name: "with a trailing note",
      text: page(2, 9_000),
      shown: undefined,
      note: "\n\n[the page was cut]",
    },
    { name: "truncated", text: page(3, 60_000), shown: undefined, note: "" },
  ];
  const stubs = async (replay: boolean) => {
    const { engine, messages, turn } = run();
    const kept: string[] = [];
    for (const [index, item] of cases.entries()) {
      const id = `call-case-${index}`;
      const input = { tabId: 7, case: item.name };
      const shown = await (replay ? run().engine : engine).acceptToolOutput({
        toolCallId: id,
        toolName: "snapshot",
        input,
        text: item.text,
        repeatable: false,
      });
      const text = `${shown.text}${item.note}`;
      if (replay)
        engine.restoreToolOutput({
          toolCallId: id,
          toolName: "snapshot",
          input,
          text,
          artifact: shown.artifact,
        });
      messages.push(
        {
          ...assistantMessage(model),
          content: [
            { type: "toolCall", id, name: "snapshot", arguments: input },
          ],
        },
        {
          role: "toolResult",
          toolCallId: id,
          toolName: "snapshot",
          content: [{ type: "text", text }],
          isError: false,
          timestamp: 0,
        },
      );
      kept.push(id);
    }
    for (let index = 0; index < 6; index++) await turn(page(index));
    return (await engine.transform(messages))
      .filter(
        (message) =>
          message.role === "toolResult" && kept.includes(message.toolCallId),
      )
      .map(resultText);
  };
  const live = await stubs(false);
  assert.ok(live.every((text) => text.startsWith("[Older output masked")));
  assert.deepEqual(await stubs(true), live);
});

test("the request prefix stays byte-identical between turns", async () => {
  const { engine, messages, turn } = run();
  let previous: AgentMessage[] = [];
  let changed = 0;
  for (let index = 0; index < 14; index++) {
    await turn(page(index, 2_500));
    const view = await engine.transform(messages);
    const same = previous.every(
      (message, position) =>
        JSON.stringify(message) === JSON.stringify(view[position]),
    );
    if (!same) changed++;
    previous = view;
  }
  assert.ok(changed <= 2, `prefix changed ${changed} times`);
});

test("an identical read on an unchanged page returns a short reference", async () => {
  const { engine, turn } = run();
  const first = await turn("same page", { tabId: 1 });
  assert.equal(first, "same page");
  const { text: repeat } = await engine.acceptToolOutput({
    toolCallId: "again",
    toolName: "snapshot",
    input: { tabId: 1, call: 1 },
    text: "same page",
    repeatable: true,
  });
  assert.match(repeat, /^Unchanged since art-/);
  const { text: changed } = await engine.acceptToolOutput({
    toolCallId: "changed",
    toolName: "snapshot",
    input: { tabId: 1, call: 1 },
    text: "new page",
    repeatable: true,
  });
  assert.equal(changed, "new page");
});

test("compaction keeps tool declarations and recent turns and folds earlier summaries", async () => {
  const { engine, messages, turn, summaries } = run(12_000);
  for (let index = 0; index < 30; index++) {
    await turn(page(index, 1_500), {}, "note ".repeat(400));
    await engine.transform(messages);
  }
  const view = await engine.transform(messages);
  assert.ok(summaries.length >= 2, "compacted more than once");
  assert.match(summaries.at(-1) || "", /<previous_summary>\nsummary/);
  assert.equal(view[0].role, "system");
  assert.ok(view[0].role === "system" && view[0].toolsAdded?.length);
  assert.ok(
    view.some(
      (message) =>
        message.role === "user" &&
        String(message.content).includes(`summary ${summaries.length}`),
    ),
  );
  assert.equal(resultText(view.at(-1)), page(29, 1_500));
});

test("old editPage arguments shrink with the masking batch, newer ones stay", async () => {
  const { engine, messages, turn } = run();
  const translation = "Übersetzter Absatz ".repeat(200);
  await turn(
    "Applied 1 of 1 edits.",
    { edits: [{ op: "setText", ref: "e1", text: translation }] },
    "",
    "editPage",
  );
  for (let index = 0; index < 8; index++) await turn(page(index));
  await turn(
    "Applied 1 of 1 edits.",
    { edits: [{ op: "setText", ref: "e2", text: translation }] },
    "",
    "editPage",
  );
  const view = JSON.stringify(await engine.transform(messages));
  assert.equal(view.split(translation).length - 1, 1);
  assert.match(view, /chars, already applied/);
});

test("compaction summarizes the whole span, task first, within the helper's window", async () => {
  const prompts: string[] = [];
  const failures: string[] = [];
  let fail = true;
  const engine = createContextEngine({
    chatId: "chat",
    store: memoryArtifacts(),
    limits: contextLimits(32_000),
    summarizerWindow: 16_000,
    async summarize(_system, prompt) {
      if (fail) {
        fail = false;
        throw new Error("helper overloaded");
      }
      prompts.push(prompt);
      return "summary";
    },
    onCompactionFailed: (error) => failures.push(error),
  });
  const messages: AgentMessage[] = [
    { role: "system", content: "Prompt", timestamp: 0 },
    { role: "user", content: "Task: FIND-THE-PRICE", timestamp: 0 },
  ];
  for (let index = 0; index < 400 && !prompts.length; index++) {
    const id = `call-${index}`;
    messages.push({
      ...assistantMessage(model),
      content: [
        { type: "text", text: "Checking the next item." },
        { type: "toolCall", id, name: "find", arguments: { index } },
      ],
    });
    messages.push({
      role: "toolResult",
      toolCallId: id,
      toolName: "find",
      content: [
        {
          type: "text",
          text: (
            await engine.acceptToolOutput({
              toolCallId: id,
              toolName: "find",
              input: { index },
              text: `fact-${index}: ${"result text ".repeat(40)}`,
              repeatable: false,
            })
          ).text,
        },
      ],
      isError: false,
      timestamp: 0,
    });
    await engine.transform(messages);
  }
  assert.deepEqual(failures, ["helper overloaded"]);
  const [prompt] = prompts;
  assert.ok(prompt, "compacted");
  assert.ok(prompt.length < 16_000 * 0.6 * 3.5 + 2_000);
  const task = prompt.indexOf("FIND-THE-PRICE");
  assert.ok(task > 0 && task < prompt.indexOf('calls find] {"index":0}'));
  assert.ok(!/entries omitted/.test(prompt));
});

test("a repeated long snapshot of an unchanged page is a short reference", async () => {
  const { engine, turn } = run();
  const full = page(1, 30_000);
  const handle = await engine.storeText("snapshot of tab 1", full);
  const first = await turn(`viewport\n[stored as "${handle}"]`, { tabId: 1 });
  const again = await engine.storeText("snapshot of tab 1", full);
  assert.equal(again, handle);
  const { text: repeat } = await engine.acceptToolOutput({
    toolCallId: "again",
    toolName: "snapshot",
    input: { tabId: 1, call: 1 },
    text: first,
    repeatable: true,
  });
  assert.match(repeat, /^Unchanged since art-/);
});
