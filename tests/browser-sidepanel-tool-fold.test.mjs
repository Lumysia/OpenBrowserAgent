import assert from "node:assert/strict";
import { test } from "node:test";
import { formatCount, getMessages } from "../src/shared/i18n.ts";
import { TOOL_NAME } from "../src/shared/tool-names.ts";
import { sendComposer, typeComposer } from "./browser-composer.mjs";
import { clickElement, pressKey } from "./cdp-input.mjs";
import { setTimeout as delay } from "node:timers/promises";
import { poll } from "./chromium.mjs";
import {
  BROWSER_TEST_TIMEOUT,
  fixtureProvider,
  servePages,
  startExtension,
} from "./browser-harness.mjs";
import { reply } from "./provider-fixtures.ts";

const t = getMessages("en-US");
const tabsLabel = t.sidepanel.tool[TOOL_NAME.tabs];
const actLabel = t.sidepanel.tool[TOOL_NAME.act];
const WAIT_MS = 4000;

const list = (id) => ({ id, name: TOOL_NAME.tabs, args: { action: "list" } });

async function think(response, toolResults, done) {
  const chunk = (delta, finish_reason = null) =>
    response.write(
      `data: ${JSON.stringify({
        id: "chat_fixture",
        object: "chat.completion.chunk",
        choices: [{ index: 0, delta, finish_reason }],
      })}\n\n`,
    );
  response.writeHead(200, { "Content-Type": "text/event-stream" });
  chunk({ reasoning_content: "Weighing which tab to look at" });
  await delay(700);
  chunk({ reasoning_content: " first." });
  await delay(700);
  chunk({ content: toolResults ? done : "Looking at the tabs." });
  if (!toolResults)
    chunk({
      tool_calls: [
        {
          index: 0,
          id: "k1",
          type: "function",
          function: { name: TOOL_NAME.tabs, arguments: '{"action":"list"}' },
        },
      ],
    });
  chunk({}, toolResults ? "stop" : "tool_calls");
  response.end("data: [DONE]\n\n");
}

const sampleFrames = (panel) =>
  panel.call(() => {
    const ids = new WeakMap();
    let next = 0;
    const id = (node) => {
      if (!ids.has(node)) ids.set(node, next++);
      return ids.get(node);
    };
    const start = document.querySelectorAll(".message").length;
    const frames = [];
    window.__frames = frames;
    const sample = () => {
      const message = document.querySelectorAll(".message")[start + 1];
      if (message)
        frames.push(
          [...message.children].map((child) => ({
            id: id(child),
            kind: child.classList.contains("tool-run")
              ? "run"
              : child.classList.contains("assistant-text")
                ? "text"
                : child.className,
            state: child.dataset.state,
            summary: child.querySelector(".tool-run-steps")?.textContent,
            expanded: child
              .querySelector(".ui-collapsible-trigger")
              ?.getAttribute("aria-expanded"),
            rows: [
              ...child.querySelectorAll(".tool-run-list > .tool-fold-row"),
            ].map(id),
          })),
        );
      if (!window.__stopFrames) requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });

function scenario(request, baseUrl) {
  const messages = request.body.messages;
  const user = messages.findLastIndex((item) => item.role === "user");
  const prompt = JSON.stringify(messages[user]?.content || "");
  const results = messages
    .slice(user + 1)
    .filter((item) => item.role === "tool")
    .map((item) => String(item.content));
  const steps = prompt.includes("FOLD")
    ? [
        { text: "Checking the tabs.", calls: [list("f1")] },
        { calls: [list("f2")] },
        {
          calls: [{ id: "f3", name: TOOL_NAME.tabs, args: { action: "x" } }],
        },
        { text: "Between the runs.", calls: [list("f4")] },
        { text: "FOLD done." },
      ]
    : prompt.includes("LIVE")
      ? [
          {
            calls: [
              {
                id: "v1",
                name: TOOL_NAME.tabs,
                args: { action: "open", url: `${baseUrl}/page` },
              },
            ],
          },
          { calls: [list("v2")] },
          {
            calls: [
              {
                id: "v3",
                name: TOOL_NAME.act,
                args: {
                  tabId: Number(/"tabId":\s*(\d+)/.exec(results[0])?.[1]),
                  steps: [{ action: "wait", ms: WAIT_MS }],
                },
              },
            ],
          },
          { text: "LIVE done." },
        ]
      : [{ text: "AFTER done." }];
  return steps[Math.min(results.length, steps.length - 1)];
}

const runState = (panel, index) =>
  panel.call((index) => {
    const run = document.querySelectorAll(".tool-run")[index];
    if (!run) return undefined;
    const trigger = run.querySelector(".ui-collapsible-trigger");
    return {
      expanded: trigger.getAttribute("aria-expanded"),
      summary: trigger.textContent,
      rows: [...run.querySelectorAll(".tool-run-list > .tool-fold-row")].map(
        (row) => ({
          state: row.dataset.state,
          title: row.querySelector(".tool-fold-title").textContent,
          expanded: row
            .querySelector(".ui-collapsible-trigger")
            .getAttribute("aria-expanded"),
          detail: !!row.querySelector(".tool-fold-detail"),
          running: row.querySelector(".shiny-text")?.textContent || "",
        }),
      ),
    };
  }, index);

const toggleRun = (panel, index) =>
  panel.call(async (index) => {
    const run = document.querySelectorAll(".tool-run")[index];
    run.querySelector(".ui-collapsible-trigger").click();
    await new Promise((resolve) => requestAnimationFrame(resolve));
    return [...run.querySelectorAll(".ui-collapsible-content")]
      .flatMap((element) => element.getAnimations())
      .map((animation) => animation.animationName);
  }, index);

test(
  "side panel folds tool runs between model text and keeps what the user opened",
  { timeout: BROWSER_TEST_TIMEOUT },
  async () => {
    let baseUrl = "";
    const session = await startExtension({
      handle: (request, response) => {
        if (
          servePages(
            { "/page": "<title>Page</title><p>Hi</p>" },
            request,
            response,
          )
        )
          return;
        if (!request.url.startsWith("/v1/"))
          return response.writeHead(404).end();
        const messages = request.body.messages;
        const last = JSON.stringify(
          messages.findLast((item) => item.role === "user")?.content || "",
        );
        if (last.includes("THINK"))
          return think(
            response,
            messages.at(-1).role === "tool",
            "THINK done.",
          );
        reply(response, "openai", scenario(request, baseUrl));
      },
      storage: (url) => ({
        provider: { fixture: fixtureProvider(url) },
        language: "en-US",
        preferences: { selectedModelId: "fixture", autoRetry: false },
      }),
    });
    baseUrl = session.fixture.baseUrl;
    const { browser, extensionUrl } = session;
    try {
      const panel = await browser.open(extensionUrl("sidepanel.html"));
      await poll(() =>
        panel.call(() => !!document.querySelector(".composer-box textarea")),
      );
      const text = () =>
        panel.call(() => document.querySelector(".messages").innerText);
      const send = async (value, done) => {
        await typeComposer(panel, value);
        await sendComposer(panel);
        await poll(async () => (await text()).includes(done), 60000);
      };

      await send("LIVE please", actLabel.running);
      const live = await poll(async () => {
        const state = await runState(panel, 0);
        return state?.rows.length === 3 && state;
      });
      assert.equal(live.expanded, "true");
      assert.deepEqual(
        live.rows.map((row) => row.running),
        ["", "", actLabel.running],
      );
      await toggleRun(panel, 0);
      await poll(async () => (await runState(panel, 0)).rows.length === 0);
      await toggleRun(panel, 0);
      await poll(async () => (await text()).includes("LIVE done."), 60000);
      const ended = await poll(async () => {
        const state = await runState(panel, 0);
        return state.rows.every((row) => !row.running) && state;
      });
      assert.equal(ended.expanded, "true");
      assert.ok(
        ended.summary.includes(
          formatCount(t.display.toolSteps.actSteps.wait, 1),
        ),
        ended.summary,
      );

      await send("FOLD please", "FOLD done.");
      const folded = await poll(async () => {
        const state = await runState(panel, 1);
        return !state.rows.length && state;
      });
      assert.equal(folded.expanded, "false");
      const steps = t.display.toolSteps;
      assert.equal(
        folded.summary,
        [
          formatCount(steps.runSteps, 3),
          formatCount(steps.runSummary.tabs, 3),
        ].join(""),
      );
      assert.equal(
        await panel.call(() => {
          const line = document.querySelectorAll(".tool-run-summary")[1];
          return line.getClientRects().length === 1 &&
            line.scrollHeight <= line.clientHeight + 1
            ? getComputedStyle(line).fontWeight
            : "wrapped";
        }),
        "400",
      );
      const order = await panel.call(() =>
        [
          ...document.querySelectorAll(
            ".message:last-child :is(.assistant-text, .tool-card)",
          ),
        ].map((item) =>
          item.classList.contains("tool-run")
            ? "run"
            : item.classList.contains("tool-fold")
              ? "call"
              : item.textContent.trim().split(/\s+/).slice(0, 2).join(" "),
        ),
      );
      assert.deepEqual(order, [
        "Checking the",
        "run",
        "Between the",
        "run",
        "FOLD done.",
      ]);
      assert.deepEqual(
        await panel.call(() =>
          [
            ...document.querySelectorAll(".message:last-child .assistant-text"),
          ].map((text) => text.querySelectorAll(".assistant-actions").length),
        ),
        [0, 0, 1],
      );

      await panel.call(() =>
        document
          .querySelectorAll(".tool-run")[1]
          .querySelector(".ui-collapsible-trigger")
          .focus(),
      );
      await pressKey(panel, " ");
      const opened = await poll(async () => {
        const state = await runState(panel, 1);
        return state.rows.length === 3 && state;
      });
      assert.equal(opened.expanded, "true");
      assert.deepEqual(
        opened.rows.map((row) => [row.title, row.state]),
        [
          [t.display.toolSteps.tabTitles.list, "done"],
          [t.display.toolSteps.tabTitles.list, "done"],
          [tabsLabel.done, "error"],
        ],
      );
      assert.deepEqual(await toggleRun(panel, 1), ["conceal"]);
      await poll(async () => (await runState(panel, 1)).rows.length === 0);
      assert.deepEqual(await toggleRun(panel, 1), ["reveal"]);
      await poll(async () => (await runState(panel, 1)).rows.length === 3);

      await panel.call(() =>
        document
          .querySelectorAll(".tool-run")[1]
          .querySelector(".tool-fold-row .ui-collapsible-trigger")
          .click(),
      );
      await poll(async () => (await runState(panel, 1)).rows[0].detail);
      assert.equal(
        await panel.call(
          (label) =>
            !!document
              .querySelectorAll(".tool-run")[1]
              .querySelector(`.tool-fold-detail button[aria-label="${label}"]`),
          t.sidepanel.toolRawData,
        ),
        true,
      );

      await send("AFTER please", "AFTER done.");
      const kept = await runState(panel, 1);
      assert.equal(kept.expanded, "true");
      assert.deepEqual(
        kept.rows.map((row) => row.expanded),
        ["true", "false", "false"],
      );

      await clickElement(panel, `button[aria-label="${t.words.newChat}"]`);
      await poll(async () => !(await runState(panel, 0)));
      await clickElement(
        panel,
        `button[aria-label="${t.sidepanel.chatHistory}"]`,
      );
      await clickElement(panel, ".history-select");
      const remounted = await poll(() => runState(panel, 1));
      assert.equal(remounted.expanded, "true");
      assert.deepEqual(
        remounted.rows.map((row) => row.expanded),
        ["true", "false", "false"],
      );

      assert.deepEqual(await toggleRun(panel, 1), ["conceal"]);
      await poll(async () => (await runState(panel, 1)).rows.length === 0);
      assert.equal((await runState(panel, 1)).expanded, "false");

      await sampleFrames(panel);
      await send("THINK please", "THINK done.");
      await delay(300);
      const frames = await panel.call(() => {
        window.__stopFrames = true;
        return window.__frames;
      });
      const seen = [];
      for (const frame of frames) {
        const ids = frame.map((item) => item.id);
        assert.deepEqual(
          ids,
          [...ids].sort((a, b) => a - b),
          JSON.stringify(frame),
        );
        for (const known of seen)
          assert.ok(ids.includes(known), `node ${known} left the reply`);
        seen.push(...ids.filter((item) => !seen.includes(item)));
        assert.ok(
          frame.every((item) => ["run", "text"].includes(item.kind)),
          JSON.stringify(frame),
        );
      }
      const runs = new Map();
      for (const frame of frames)
        for (const item of frame.filter((item) => item.kind === "run")) {
          const before = runs.get(item.id);
          if (!before) assert.equal(item.expanded, "true", "started folded");
          else if (before.expanded === "false")
            assert.equal(item.expanded, "false", "opened again");
          else if (item.expanded === "true")
            assert.deepEqual(
              item.rows.slice(0, before.rows.length),
              before.rows,
              "a row left an open group",
            );
          runs.set(item.id, item);
        }
      assert.deepEqual(
        [...runs.values()].map((item) => item.expanded),
        ["false", "false"],
      );
      const thinking = frames.find((frame) => frame[0]?.kind === "run");
      assert.deepEqual(
        [thinking[0].summary, thinking[0].state, thinking[0].expanded],
        [t.sidepanel.runInfo.reasoning, "loading", "true"],
      );
      const kinds = frames.at(-1).map((item) => item.kind);
      assert.deepEqual(kinds, ["run", "text", "run", "text"]);
      assert.deepEqual(
        frames.at(-1).map((item) => item.summary),
        [
          t.sidepanel.runInfo.reasoning,
          undefined,
          formatCount(t.display.toolSteps.runSteps, 1),
          undefined,
        ],
      );
    } finally {
      await session.close();
    }
  },
);
