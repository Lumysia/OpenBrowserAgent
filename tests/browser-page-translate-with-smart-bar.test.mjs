import assert from "node:assert/strict";
import { test } from "node:test";
import { poll } from "./chromium.mjs";
import {
  articlePage,
  fixtureTranslator,
  startPageTranslate,
  translationIn,
} from "./page-translate-fixture.mjs";
import { BROWSER_TEST_TIMEOUT } from "./browser-harness.mjs";

test(
  "page translation starts on the first click with the smart bar on",
  { timeout: BROWSER_TEST_TIMEOUT },
  async () => {
    const session = await startPageTranslate({
      pages: { "/article": articlePage({ paragraphs: 8 }) },
      answer: fixtureTranslator(),
      smartBar: { enabled: true },
    });
    const { browser, url, clickMenu } = session;
    const pageUrl = url("/article");
    try {
      const page = await browser.open(pageUrl);
      await poll(() => page.call(() => document.readyState === "complete"));
      await clickMenu(pageUrl);
      const intro = await poll(() => translationIn(page, "#intro"));
      assert.match(intro, /^FR: /);
    } finally {
      await session.close();
    }
  },
);
