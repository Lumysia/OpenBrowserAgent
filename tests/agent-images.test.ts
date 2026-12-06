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
  test(`${protocol}: an image a tool returned is sent once, the user's own image in every request`, async () => {
    const { fixture, run, requests } = await lookingRun(protocol);
    try {
      assert.equal(requests.length, 4);
      assert.deepEqual(requests.map(imagesIn), [1, 2, 2, 1]);
      assert.match(
        resultTexts(requests[2])[0],
        new RegExp(SPENT_IMAGE.slice(1, 40)),
      );
      assert.doesNotMatch(resultTexts(requests[1])[0], /no longer in context/);
    } finally {
      run.close();
      await fixture.close();
    }
  });

test("a replayed chat shows the same stubs the run showed", async () => {
  const { fixture, run, parts, requests } = await lookingRun("openai");
  try {
    const live = toolResults(requests[3]).map((item) => item.content);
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
    assert.deepEqual(replayed.slice(0, 2), live.slice(0, 2));
  } finally {
    run.close();
    await fixture.close();
  }
});

test("openai: each request starts with everything the previous one sent up to its last reply, byte for byte", async () => {
  const { fixture, run, requests } = await lookingRun("openai");
  try {
    for (let index = 0; index < requests.length - 1; index++) {
      const sent: Array<{ role: string }> = requests[index].body.messages;
      const answered = sent.findLastIndex(
        (message) => message.role === "assistant",
      );
      assert.deepEqual(
        requests[index + 1].body.messages.slice(0, answered + 1),
        sent.slice(0, answered + 1),
        `request ${index + 2}`,
      );
    }
  } finally {
    run.close();
    await fixture.close();
  }
});
