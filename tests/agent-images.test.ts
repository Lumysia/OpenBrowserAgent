import assert from "node:assert/strict";
import { test } from "node:test";
import { SPENT_IMAGE } from "../src/background/context/images";
import { runPiAgent } from "../src/background/pi-runtime";
import {
  applyPart,
  streamPartFromChunk,
} from "../src/shared/chat-stream-parts";
import type { ChatPart, UploadedAttachment } from "../src/shared/types";
import { installPiRuntimeBrowser, setupPiRuntime } from "./pi-runtime-helpers";
import {
  providerFixture,
  reply,
  toolResults,
  type FixtureProtocol,
  type FixtureRequest,
} from "./provider-fixtures";

installPiRuntimeBrowser();

const PIXEL =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg";

const picture: UploadedAttachment = {
  id: "mine",
  name: "mine.png",
  type: "image/png",
  size: 80,
  kind: "image",
  dataUrl: `data:image/png;base64,${PIXEL}`,
};

const looks = (id: string) => ({
  id,
  name: "read",
  args: { source: "attachment:mine" },
});

const imagesIn = (request: FixtureRequest) =>
  JSON.stringify(request.body).split(PIXEL).length - 1;

const resultTexts = (request: FixtureRequest) =>
  toolResults(request).map((result) => {
    const content = result.content ?? result.parts ?? result;
    return typeof content === "string"
      ? content
      : JSON.stringify(content).replace(/\\n/g, "\n");
  });

async function lookingRun(protocol: "openai" | "anthropic" | "gemini") {
  const script = [
    { calls: [looks("look_1")] },
    { calls: [looks("look_2")] },
    { calls: [looks("look_3")] },
    { calls: [{ id: "list", name: "tabs", args: { action: "list" } }] },
    { text: "Done" },
  ];
  const fixture = await providerFixture((request, response, requests) =>
    reply(response, request.protocol, script[requests.length - 1]),
  );
  const run = setupPiRuntime(fixture.baseUrl, protocol);
  run.options.maxToolSteps = 6;
  run.options.setup.attachments = [picture];
  try {
    await runPiAgent(run.options);
    let parts: ChatPart[] = [];
    for (const event of run.session.events) {
      const part =
        event.type === "chunk" ? streamPartFromChunk(event.chunk).part : null;
      if (part) parts = applyPart(parts, part);
    }
    return { fixture, run, parts, requests: [...fixture.requests] };
  } catch (error) {
    run.close();
    await fixture.close();
    throw error;
  }
}

for (const protocol of ["openai", "anthropic", "gemini"] as const)
  test(`${protocol}: the two newest images a tool returned are sent, older ones are stubs, the user's own image stays`, async () => {
    const { fixture, run, requests } = await lookingRun(protocol);
    try {
      assert.equal(requests.length, 5);
      assert.deepEqual(requests.map(imagesIn), [1, 2, 3, 3, 3]);
      assert.doesNotMatch(resultTexts(requests[2])[0], /no longer in context/);
      assert.match(
        resultTexts(requests[3])[0],
        new RegExp(SPENT_IMAGE.slice(1, 40)),
      );
      assert.doesNotMatch(resultTexts(requests[3])[1], /no longer in context/);
    } finally {
      run.close();
      await fixture.close();
    }
  });

test("a replayed chat shows the same stubs the run showed", async () => {
  const { fixture, run, parts, requests } = await lookingRun("openai");
  try {
    const live = toolResults(requests[4]).map((item) => item.content);
    const stored = parts.find((part) => part.id === "look_1");
    assert.equal(stored?.result?.image, true);
    assert.match(
      stored?.result?.text ?? "",
      /\nImage received at \d{4}-\d\d-\d\dT[\d:]{8}Z\./,
    );
    assert.equal(live[0], `${stored?.result?.text}\n${SPENT_IMAGE}`);

    const second = setupPiRuntime(fixture.baseUrl);
    second.options.maxToolSteps = 6;
    second.options.messages = [
      ...run.options.messages,
      {
        id: "answer",
        role: "assistant",
        content: "Done",
        createdAt: 2,
        parts,
      },
      { id: "u2", role: "user", content: "And now?", createdAt: 3 },
    ];
    await runPiAgent(second.options);
    second.close();
    const replayed = toolResults(fixture.requests.at(-1)!).map(
      (item) => item.content,
    );
    assert.equal(replayed[0], live[0]);
    assert.match(String(replayed[1]), /no longer in context/);
    assert.match(String(replayed[2]), /no longer in context/);
  } finally {
    run.close();
    await fixture.close();
  }
});

test("openai: each request starts with what the previous one sent, except where an older image became a stub", async () => {
  const { fixture, run, requests } = await lookingRun("openai");
  try {
    let stubbed = 0;
    for (let index = 0; index < requests.length - 1; index++) {
      const sent: Array<{ role: string }> = requests[index].body.messages;
      const next: Array<{ role: string }> = requests[index + 1].body.messages;
      const answered = sent.findLastIndex(
        (message) => message.role === "assistant",
      );
      const changed = sent
        .slice(0, answered + 1)
        .findIndex(
          (message, position) =>
            JSON.stringify(message) !== JSON.stringify(next[position]),
        );
      if (changed < 0) continue;
      stubbed++;
      assert.match(
        JSON.stringify(next[changed]),
        /no longer in context/,
        `request ${index + 2}`,
      );
    }
    assert.equal(stubbed, 1);
  } finally {
    run.close();
    await fixture.close();
  }
});
