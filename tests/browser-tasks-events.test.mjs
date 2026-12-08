import assert from "node:assert/strict";
import { test } from "node:test";
import { TOOL_NAME } from "../src/shared/tool-names.ts";
import { BROWSER_TEST_TIMEOUT } from "./browser-harness.mjs";
import {
  pricePage,
  ranAfter,
  runStarts,
  seedTasks,
  startTaskExtension,
  thisDevice,
} from "./browser-tasks-helpers.mjs";

test(
  "a page whose address matches starts the task, which works in that tab and leaves it open",
  { timeout: BROWSER_TEST_TIMEOUT },
  async () => {
    const session = await startTaskExtension({
      pages: { "/products/7": pricePage(42), "/about": pricePage(1) },
      model: (body) =>
        body.messages.some((message) => message.role === "tool")
          ? { text: "The bracket costs 42." }
          : {
              calls: [
                {
                  id: "result",
                  name: TOOL_NAME.taskResult,
                  args: { outcome: "report", summary: "It costs 42." },
                },
              ],
            },
    });
    const { browser, fixture, options } = session;
    try {
      const deviceId = await thisDevice(options);
      const pattern = `${new URL(session.url("/")).host}/products/*`;
      await seedTasks(options, [
        {
          id: "e1",
          title: "Price history",
          prompt: "Check this product's price history",
          agentId: "general-agent",
          deviceId,
          enabled: true,
          createdAt: Date.now(),
          updatedAt: Date.now(),
          trigger: {
            kind: "event",
            event: "pageLoaded",
            urlPattern: pattern,
            coalesceSeconds: 0,
            maxRunsPerHour: 6,
          },
        },
      ]);
      await browser.open(session.url("/about"));
      const product = await browser.open(session.url("/products/7"));
      const state = await ranAfter(options, "e1");
      assert.equal(state.lastResult.status, "reported");
      const [start] = runStarts(fixture.requests);
      const prompt = JSON.stringify(start.body.messages);
      assert.match(prompt, /products\/7/);
      assert.doesNotMatch(prompt, /\/about/);
      assert.match(prompt, /Your working tab is tab \d+/);
      assert.equal(runStarts(fixture.requests).length, 1);
      assert.equal(state.eventRuns.length, 1);
      assert.equal(state.events, undefined);
      assert.equal(await product.call(() => location.pathname), "/products/7");
    } finally {
      await session.close();
    }
  },
);
