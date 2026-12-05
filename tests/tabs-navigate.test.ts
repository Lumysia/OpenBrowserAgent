import assert from "node:assert/strict";
import { test } from "node:test";
import { createRunTab } from "../src/background/run-tab";
import { tabsTool } from "../src/background/tools/tabs";
import type { ToolContext } from "../src/background/tools/types";
import { toolBrowser } from "./tool-fixtures";

function setup() {
  toolBrowser([{ id: 1, title: "Start", url: "https://start.test/" }]);
  const context = {
    run: { tab: createRunTab("chat"), onEnd() {} },
    toolCallId: "call",
    progress() {},
  } as unknown as ToolContext;
  return (input: Record<string, unknown>) =>
    tabsTool.execute({ tabId: 1, ...input }, context);
}

test("navigate reports the new page", async () => {
  const call = setup();
  const result = await call({ action: "navigate", url: "https://next.test/" });
  assert.equal(result.isError, undefined);
  assert.match(result.text, /https:\/\/next\.test\/\nRefs from the previous/);
});

test("navigate refuses URLs the tools cannot open", async () => {
  const call = setup();
  for (const [url, message] of [
    ["data:text/html,<p>hi</p>", /^data: URLs are not supported/],
    ["chrome://settings", /^chrome: URLs are not supported/],
    ["javascript:alert(1)", /^javascript: URLs are not supported/],
    ["example.com/page", /is not a full URL/],
  ] as const) {
    const result = await call({ action: "navigate", url });
    assert.equal(result.isError, true, url);
    assert.match(result.text, message, url);
  }
  assert.equal((await chrome.tabs.get(1)).url, "https://start.test/");
});

test("navigate fails when the tab stays where it was", async () => {
  const call = setup();
  chrome.tabs.update = (async (id: number) =>
    chrome.tabs.get(id)) as unknown as typeof chrome.tabs.update;
  const result = await call({ action: "navigate", url: "https://next.test/" });
  assert.equal(result.isError, true);
  assert.equal(
    result.text,
    "Tab 1 is still on Start | https://start.test/: the browser did not open https://next.test/.",
  );
  const same = await call({ action: "navigate", url: "https://start.test" });
  assert.equal(same.isError, undefined);
});
