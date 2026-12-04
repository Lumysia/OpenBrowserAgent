import assert from "node:assert/strict";
import { test } from "node:test";
import { pressKey, typeText } from "./cdp-input.mjs";
import { poll } from "./chromium.mjs";
import {
  composerFixture,
  sendComposer,
  typeComposer,
} from "./browser-composer.mjs";
import { reply } from "./provider-fixtures.ts";
import { BROWSER_TEST_TIMEOUT } from "./browser-harness.mjs";

async function chatRequest(fixture) {
  const find = () =>
    fixture.requests
      .map((request) => JSON.stringify(request.body))
      .find((body) => body.includes("<message>"));
  await poll(() => !!find(), 30000);
  return find();
}

test(
  "the / picker picks a skill for the request",
  { timeout: BROWSER_TEST_TIMEOUT },
  async () => {
    const fixture = await composerFixture((request, response) =>
      reply(response, request.protocol, { text: "Done." }),
    );
    const { page } = fixture;
    const key = (name) => pressKey(page, name);
    const options = () =>
      page.call(() =>
        [...document.querySelectorAll("#slash-skill-picker [role=option]")].map(
          (option) => ({
            name: option.querySelector("strong")?.textContent,
            active: option.getAttribute("aria-selected") === "true",
          }),
        ),
      );
    try {
      await fixture.configure();
      await typeComposer(page, "/");
      await poll(async () => (await options()).length >= 2);
      await typeText(page, "bridge");
      await poll(async () => {
        const shown = await options();
        return (
          shown.length >= 1 &&
          shown.length < 5 &&
          shown[0].name === "Local execution bridge setup"
        );
      });
      await page.call(() => {
        const box = document.querySelector(".composer-box textarea");
        box.focus();
        box.setSelectionRange(box.value.length, box.value.length);
      });
      await page.call(() => {
        const box = document.querySelector(".composer-box textarea");
        const setter = Object.getOwnPropertyDescriptor(
          HTMLTextAreaElement.prototype,
          "value",
        ).set;
        setter.call(box, "/");
        box.dispatchEvent(new Event("input", { bubbles: true }));
      });
      await poll(async () => (await options()).length >= 2);
      const listed = await options();
      assert.equal(listed[0].active, true);
      await key("ArrowDown");
      await poll(async () => (await options())[1]?.active === true);
      const picked = listed[1].name;
      await key("Enter");
      await poll(() =>
        page.call(
          (name) =>
            !document.querySelector("#slash-skill-picker") &&
            document.querySelector(".composer-box textarea").value === "" &&
            [...document.querySelectorAll(".context-card strong")].some(
              (item) => item.textContent === name,
            ),
          picked,
        ),
      );
      await typeComposer(page, "Help me with this.");
      await sendComposer(page);
      const sent = await chatRequest(fixture);
      assert.match(sent, /<skill name=\\"[a-z0-9-]+\\">/);
      assert.match(sent, /picked this skill for this request/);
      assert.match(sent, /Help me with this\./);
      await poll(() =>
        page.call(
          (name) =>
            ![...document.querySelectorAll(".context-card strong")].some(
              (item) => item.textContent === name,
            ) &&
            [...document.querySelectorAll(".message .message-label")].some(
              (item) => item.textContent.includes(name),
            ),
          picked,
        ),
      );
    } finally {
      await fixture.close();
    }
  },
);

test(
  "typing /name and a request picks the named skill",
  { timeout: BROWSER_TEST_TIMEOUT },
  async () => {
    const fixture = await composerFixture((request, response) =>
      reply(response, request.protocol, { text: "Done." }),
    );
    const { page } = fixture;
    try {
      await fixture.configure();
      await typeComposer(page, "/skill-creator save this as a skill");
      await sendComposer(page);
      const sent = await chatRequest(fixture);
      assert.match(sent, /<skill name=\\"skill-creator\\">/);
      assert.match(sent, /<message>\\nsave this as a skill\\n<\/message>/);
    } finally {
      await fixture.close();
    }
  },
);
