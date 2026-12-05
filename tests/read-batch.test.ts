import assert from "node:assert/strict";
import { afterEach, mock, test } from "node:test";
import { readTool } from "../src/background/tools/read";
import type { ToolContext } from "../src/background/tools/types";
import { testLimits } from "./test-limits";

afterEach(() => mock.restoreAll());

const ENDPOINT = "https://shop.test/api/transit";

function serve(body: (url: URL) => { status?: number; text: string }) {
  mock.method(globalThis, "fetch", async (input: string) => {
    const reply = body(new URL(input));
    return new Response(reply.text, {
      status: reply.status ?? 200,
      headers: { "Content-Type": "application/json" },
    });
  });
}

function context() {
  const stored: Array<{ label: string; text: string }> = [];
  const run = {
    limits: testLimits,
    agent: { toolGroups: ["pages"] },
    tab: { id: undefined },
    storeArtifact: async (label: string, text: string) => {
      stored.push({ label, text });
      return "art-batch";
    },
  };
  return {
    stored,
    context: {
      run,
      toolCallId: "call",
      progress() {},
    } as unknown as ToolContext,
  };
}

test("one read call takes several sources and labels each, failures included", async () => {
  serve((url) =>
    url.searchParams.get("id") === "3"
      ? { status: 404, text: "" }
      : {
          text: `{"order":"${url.searchParams.get("id")}","expressId":"YT${url.searchParams.get("id")}"}`,
        },
  );
  const { context: call } = context();
  const result = await readTool.execute(
    { sources: [1, 2, 3].map((id) => `${ENDPOINT}?id=${id}`) },
    call,
  );
  assert.equal(result.isError, false);
  assert.match(result.text, /^\[3 sources, 1 failed\]/);
  assert.match(
    result.text,
    /## 1\. https:\/\/shop\.test\/api\/transit\?id=1\n\{"order":"1","expressId":"YT1"\}/,
  );
  assert.match(result.text, /## 2\. .*id=2\n\{"order":"2"/);
  assert.match(result.text, /## 3\. .*id=3\nFetching .* failed with HTTP 404/);
  assert.deepEqual(
    result.sources?.map((source) => source.url),
    [1, 2].map((id) => `${ENDPOINT}?id=${id}`),
  );
});

test("search runs in every source of a batch", async () => {
  serve((url) => ({
    text: `{"padding":"${"x".repeat(500)}","expressId":"YT${url.searchParams.get("id")}"}`,
  }));
  const { context: call } = context();
  const result = await readTool.execute(
    {
      sources: [1, 2].map((id) => `${ENDPOINT}?id=${id}`),
      search: "/YT\\d+/",
    },
    call,
  );
  assert.match(result.text, /searched for/);
  assert.match(result.text, /## 1\.[^#]*«YT1»/s);
  assert.match(result.text, /## 2\.[^#]*«YT2»/s);
});

test("a batch longer than the read budget is stored whole and continued from the handle", async () => {
  serve(() => ({ text: `{"v":"${"y".repeat(15_000)}"}` }));
  const { context: call, stored } = context();
  const result = await readTool.execute(
    { sources: [1, 2, 3].map((id) => `${ENDPOINT}?id=${id}`) },
    call,
  );
  assert.equal(stored.length, 1);
  assert.match(stored[0].text, /## 3\./);
  assert.match(
    result.text,
    /^\[art-batch: 3 sources \| characters 0-\d+ of \d+/,
  );
  assert.match(result.text, /read on with source="art-batch" and offset=\d+/);
});

test("source and sources together are refused, and too many sources too", async () => {
  const { context: call } = context();
  const both = await readTool.execute(
    { source: "tab", sources: [ENDPOINT] },
    call,
  );
  assert.equal(both.isError, true);
  const many = await readTool.execute(
    { sources: Array.from({ length: 31 }, (_, id) => `${ENDPOINT}?id=${id}`) },
    call,
  );
  assert.equal(many.isError, true);
});

test("encoding base64 returns the raw bytes of a text URL", async () => {
  mock.method(
    globalThis,
    "fetch",
    async () =>
      new Response("User-agent: *", {
        headers: { "Content-Type": "text/plain" },
      }),
  );
  const { context: call } = context();
  const result = await readTool.execute(
    { source: "https://shop.test/robots.txt", encoding: "base64" },
    call,
  );
  assert.match(result.text, /as base64/);
  assert.match(result.text, /VXNlci1hZ2VudDogKg==/);
});
