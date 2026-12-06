import assert from "node:assert/strict";
import { test } from "node:test";
import { formatCount, getMessages } from "../src/shared/i18n.ts";
import { TOOL_NAME } from "../src/shared/tool-names.ts";
import { sendComposer, typeComposer } from "./browser-composer.mjs";
import { clickElement, pressKey } from "./cdp-input.mjs";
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
      rows: [
        ...run.querySelectorAll(
          ".tool-run-list:not(.tool-run-live) > .tool-fold-row",
        ),
      ].map((row) => ({
        state: row.dataset.state,
        title: row.querySelector(".tool-fold-title").textContent,
        expanded: row
          .querySelector(".ui-collapsible-trigger")
          .getAttribute("aria-expanded"),
        detail: !!row.querySelector(".tool-fold-detail"),
      })),
      live: [...run.querySelectorAll(".tool-run-live > .tool-fold-row")].map(
        (row) => row.querySelector(".shiny-text")?.textContent || "",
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
        return state?.live.length && state;
      });
      assert.equal(live.expanded, "false");
      assert.deepEqual(live.live, [actLabel.running]);
      assert.deepEqual(live.rows, []);
      await poll(async () => (await text()).includes("LIVE done."), 60000);
      const ended = await poll(async () => {
        const state = await runState(panel, 0);
        return !state.live.length && state;
      });
      assert.equal(ended.expanded, "false");
      assert.ok(
        ended.summary.includes(
          formatCount(t.display.toolSteps.actSteps.wait, 1),
        ),
        ended.summary,
      );

      await send("FOLD please", "FOLD done.");
      const folded = await runState(panel, 1);
      assert.equal(folded.expanded, "false");
      assert.deepEqual(folded.rows, []);
      const steps = t.display.toolSteps;
      assert.equal(
        folded.summary,
        [
          formatCount(steps.runSteps, 3),
          formatCount(steps.runFailed, 1),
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
        "call",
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
      assert.notEqual(
        await panel.call(
          () =>
            getComputedStyle(document.querySelector(".tool-run-failed")).color,
        ),
        await panel.call(() => {
          const probe = document.createElement("span");
          probe.style.color = "var(--destructive)";
          document.body.append(probe);
          const color = getComputedStyle(probe).color;
          probe.remove();
          return color;
        }),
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
    } finally {
      await session.close();
    }
  },
);
