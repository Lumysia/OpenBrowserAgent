import assert from "node:assert/strict";
import { test } from "node:test";
import type { AgentMessage } from "@earendil-works/pi-agent-core";
import { SPENT_IMAGE } from "../src/background/context/images";
import { assistantMessage } from "../src/background/pi-provider";
import { model, page, resultText, run } from "./context-engine-fixture";

const imageCount = (view: AgentMessage[]) =>
  view.flatMap((message) =>
    message.role === "toolResult"
      ? message.content.filter((part) => part.type === "image")
      : [],
  ).length;

const screenshotsOf = (view: AgentMessage[]) =>
  view.filter(
    (message) =>
      message.role === "toolResult" && message.toolName === "screenshot",
  );

test("the two newest screenshots reach the model and the third is a text stub", async () => {
  const { engine, messages, turn } = run();
  await turn("Tab 1: shot 1", {}, "", "screenshot", true);
  assert.equal(imageCount(await engine.transform(messages)), 1);
  await turn("Tab 1: shot 2", {}, "Looking at it.", "screenshot", true);
  const two = await engine.transform(messages);
  assert.equal(imageCount(two), 2);
  assert.equal(resultText(screenshotsOf(two)[0]), "Tab 1: shot 1");
  await turn("Tab 1: shot 3", {}, "Now the other state.", "screenshot", true);
  const three = await engine.transform(messages);
  assert.equal(imageCount(three), 2);
  const [first, second, third] = screenshotsOf(three);
  assert.equal(resultText(first), `Tab 1: shot 1\n${SPENT_IMAGE}`);
  assert.ok(
    first.role === "toolResult" &&
      first.content.every((part) => part.type === "text"),
  );
  assert.equal(resultText(second), "Tab 1: shot 2");
  assert.equal(resultText(third), "Tab 1: shot 3");
});

test("every screenshot of the latest parallel batch reaches the model, even above two, and older ones are stubs", async () => {
  const { engine, messages, turn } = run();
  await turn("older", {}, "", "screenshot", true);
  messages.push({
    ...assistantMessage(model),
    content: [1, 2, 3, 4, 5].map((tabId) => ({
      type: "toolCall" as const,
      id: `shot-${tabId}`,
      name: "screenshot",
      arguments: { tabId },
    })),
  });
  for (const tabId of [1, 2, 3, 4, 5])
    messages.push({
      role: "toolResult",
      toolCallId: `shot-${tabId}`,
      toolName: "screenshot",
      content: [
        { type: "text", text: `Tab ${tabId}` },
        { type: "image", data: "AA==", mimeType: "image/png" },
      ],
      isError: false,
      timestamp: 0,
    });
  const view = await engine.transform(messages);
  assert.equal(imageCount(view.slice(-5)), 5);
  assert.equal(imageCount(view), 5);
  assert.equal(resultText(screenshotsOf(view)[0]), `older\n${SPENT_IMAGE}`);
});

test("images the user sent stay through any number of steps", async () => {
  const { engine, messages, turn } = run();
  messages.splice(2, 0, {
    role: "user",
    content: [
      { type: "text", text: "Compare with this" },
      { type: "image", data: "AA==", mimeType: "image/png" },
    ],
    timestamp: 0,
  });
  for (let shot = 1; shot <= 12; shot++)
    await turn(`shot ${shot}`, {}, "", "screenshot", true);
  const view = await engine.transform(messages);
  const sent = view.filter((message) => message.role === "user");
  assert.equal(
    sent.flatMap((message) =>
      typeof message.content === "string"
        ? []
        : message.content.filter((part) => part.type === "image"),
    ).length,
    1,
  );
  assert.equal(imageCount(view), 2);
});

test("two images stay in view however long the run, whatever the context size", async () => {
  const { engine, messages, turn } = run(1_000_000);
  for (let shot = 1; shot <= 40; shot++) {
    await turn(`shot ${shot}`, {}, "", "screenshot", true);
    assert.equal(
      imageCount(await engine.transform(messages)),
      Math.min(shot, 2),
    );
  }
});

test("a stubbed screenshot never changes again, so each request differs from the last only where a new image pushed an old one out", async () => {
  const { engine, messages, turn } = run();
  let previous: AgentMessage[] = [];
  for (let step = 1; step <= 14; step++) {
    if (step % 3 === 0) await turn(page(step, 700));
    else await turn(`shot ${step}`, {}, "", "screenshot", true);
    const view = await engine.transform(messages);
    const changed = previous.filter(
      (message, index) =>
        JSON.stringify(message) !== JSON.stringify(view[index]),
    );
    assert.ok(changed.length <= 1, `step ${step}`);
    for (const message of changed)
      assert.match(
        resultText(view[previous.indexOf(message)]),
        /no longer in context/,
      );
    previous = view;
  }
});

test("a message the user sends while the tools run does not hide the images the model has not answered yet", async () => {
  const { engine, messages, turn } = run();
  await turn("shot 1", {}, "", "screenshot", true);
  messages.push({
    role: "user",
    content: "Also check the title",
    timestamp: 0,
  });
  assert.equal(imageCount(await engine.transform(messages)), 1);
});

test("a failed call that returned an image is stubbed like any other once two newer images exist", async () => {
  const { engine, messages, turn } = run();
  await turn("shot 1", {}, "", "screenshot", true);
  const failed = messages.at(-1);
  if (failed?.role === "toolResult") failed.isError = true;
  await turn("shot 2", {}, "", "screenshot", true);
  await turn("shot 3", {}, "", "screenshot", true);
  const [first] = screenshotsOf(await engine.transform(messages));
  assert.equal(resultText(first), `shot 1\n${SPENT_IMAGE}`);
});
