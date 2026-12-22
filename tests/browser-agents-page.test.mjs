import assert from "node:assert/strict";
import { test } from "node:test";
import { OPTIONS_HASH } from "../src/shared/config.ts";
import { getMessages } from "../src/shared/i18n.ts";
import {
  BROWSER_TEST_TIMEOUT,
  fixtureProvider,
  startExtension,
} from "./browser-harness.mjs";
import { clickElement } from "./cdp-input.mjs";
import { poll } from "./chromium.mjs";

const t = getMessages("en-US").options;

test(
  "a new agent has no id badge or borrowed description, and its capabilities are Allow, Ask or Off",
  { timeout: BROWSER_TEST_TIMEOUT },
  async () => {
    const session = await startExtension({
      storage: (baseUrl) => ({
        provider: { fixture: fixtureProvider(baseUrl) },
        language: "en-US",
        preferences: { selectedModelId: "fixture" },
      }),
    });
    try {
      const page = await session.browser.open(
        session.extensionUrl(`options.html${OPTIONS_HASH.agents}`),
      );
      await clickElement(page, "button", { text: t.newAgent });
      const created = await poll(() =>
        page.call(
          () =>
            [...document.querySelectorAll("[id^=agent-]")].find((item) =>
              item.textContent.includes("New agent"),
            )?.id,
        ),
      );
      const summary = await page.call((id) => {
        const item = document.getElementById(id);
        return {
          badges: item.querySelectorAll(".ui-badge").length,
          text: item.querySelector(".ui-accordion-trigger")?.textContent,
        };
      }, created);
      assert.equal(summary.badges, 0);
      assert.doesNotMatch(
        summary.text,
        new RegExp(t.defaultAgentSummary.slice(0, 20)),
      );

      await clickElement(page, `#${created} button`, { text: t.agentTools });
      await poll(
        () =>
          page.call(
            () => document.querySelectorAll(".agent-capability-row").length > 0,
          ),
        15000,
        () =>
          page.call((id) => {
            const card = document.getElementById(id);
            const tools = card?.querySelector(".agent-tools-accordion button");
            return JSON.stringify({
              card: card?.dataset.state,
              tools: tools?.getAttribute("aria-expanded"),
              toolsTop: tools?.getBoundingClientRect().top,
              viewport: innerHeight,
            });
          }, created),
      );
      const rows = await page.call(() =>
        [...document.querySelectorAll(".agent-capability-row")].map((row) => ({
          label: row.querySelector("label")?.firstChild?.textContent,
          items: [...row.querySelectorAll("[role=radio]")].map((item) => ({
            text: item.textContent,
            on: item.getAttribute("aria-checked") === "true",
          })),
        })),
      );
      assert.ok(rows.length >= 6 && rows.length <= 9, JSON.stringify(rows));
      const commands = rows.find(
        (row) => row.label === t.agentCapabilityRows.localCommands.label,
      );
      assert.deepEqual(
        commands.items.map((item) => item.text),
        [
          t.agentCapabilityStates.allow,
          t.agentCapabilityStates.ask,
          t.agentCapabilityStates.off,
        ],
      );
      assert.equal(commands.items[0].on, true);
      const browser = rows.find(
        (row) => row.label === t.agentCapabilityRows.browser.label,
      );
      assert.equal(browser.items.length, 2);

      await page.call(
        ({ label, ask }) => {
          const row = [
            ...document.querySelectorAll(".agent-capability-row"),
          ].find(
            (item) =>
              item.querySelector("label")?.firstChild?.textContent === label,
          );
          [...row.querySelectorAll("[role=radio]")]
            .find((item) => item.textContent === ask)
            .click();
        },
        {
          label: t.agentCapabilityRows.localCommands.label,
          ask: t.agentCapabilityStates.ask,
        },
      );
      const stored = await poll(async () => {
        const { agents } = await session.options.call(() =>
          chrome.storage.local.get("agents"),
        );
        const agent = agents?.find((item) => item.id === created.slice(6));
        return agent?.askGroups ? agent : undefined;
      });
      assert.deepEqual(stored.askGroups, ["localExecution"]);
      assert.ok(!stored.toolGroups.includes("localExecution"));
      assert.ok(stored.toolGroups.includes("browser"));
    } finally {
      await session.close();
    }
  },
);
