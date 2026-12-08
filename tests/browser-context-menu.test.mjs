import assert from "node:assert/strict";
import { test } from "node:test";
import {
  CONTEXT_MENU_ID,
  contextMenuSkillId,
} from "../src/shared/context-menu.ts";
import { submitComposer } from "./browser-composer.mjs";
import { BROWSER_TEST_TIMEOUT } from "./browser-harness.mjs";
import { click as clickAt, elementCenter, hoverTooltip } from "./cdp-input.mjs";
import { poll, settled } from "./chromium.mjs";
import {
  barState,
  clickInBar,
  inSmartBar,
  resultText,
  selectText,
  startSmartBar,
} from "./smart-bar-page.mjs";

const PAGE = `<!doctype html><html lang="en"><title>Menu page</title>
<style>body{font:16px/1.4 sans-serif;margin:20px}p{width:420px}</style>
<nav><a href="/elsewhere">Site menu</a></nav>
<main>
  <h1>Release notes</h1>
  <p id="text">The quick brown fox jumps over the lazy dog.</p>
  <p>Read the <a href="/linked">full story</a> for <strong>details</strong>.</p>
</main>`;

const MENU = CONTEXT_MENU_ID;
const NOT_SELECTION = [
  "page",
  "frame",
  "link",
  "image",
  "video",
  "audio",
  "editable",
  "tab",
];

test("context menu", { timeout: BROWSER_TEST_TIMEOUT }, async (t) => {
  const prompts = [];
  const session = await startSmartBar({
    pages: { "/page": PAGE, "/linked": "<p>Linked</p>" },
    answer: async (prompt, write) => {
      prompts.push(prompt);
      write("Answer from the fixture.");
    },
    smartBar: { enabled: true },
  });
  const { browser, options, extensionUrl, url, setPreferences } = session;
  const pageUrl = url("/page");
  const worker = await session.worker();
  await worker.call(() => {
    const menus = chrome.contextMenus;
    const create = menus.create.bind(menus);
    const update = menus.update.bind(menus);
    const removeAll = menus.removeAll.bind(menus);
    self.menuItems = [];
    menus.create = (properties, callback) =>
      create(properties, () => {
        const error = chrome.runtime.lastError?.message;
        self.menuItems.push({ ...properties, error });
        callback?.();
      });
    menus.update = (id, properties, callback) => {
      const item = self.menuItems.find((entry) => entry.id === id);
      if (item) Object.assign(item, properties);
      return update(id, properties, callback);
    };
    menus.removeAll = (...args) => {
      self.menuItems = [];
      return removeAll(...args);
    };
  });
  const menuItems = () =>
    worker.call(() =>
      self.menuItems.filter((item) => !item.contexts.includes("action")),
    );
  const setMenu = (contextMenu) => setPreferences({ contextMenu });
  const agentPrompts = () =>
    prompts.filter((prompt) => prompt.includes("<message>"));
  const promptCount = () => agentPrompts().length;
  const nextPrompt = async (count) => {
    await poll(() => agentPrompts().length > count, 30000);
    return agentPrompts()[count];
  };
  try {
    const page = await browser.open(pageUrl);
    const tabId = await worker.call(
      async (url) => (await chrome.tabs.query({ url }))[0].id,
      pageUrl,
    );
    const click = (info) =>
      worker.call(
        async ({ info, tabId }) => {
          const tab = await chrome.tabs.get(tabId);
          chrome.contextMenus.onClicked.dispatch(
            { editable: false, frameId: 0, pageUrl: tab.url, ...info },
            tab,
          );
        },
        { info, tabId },
      );

    await t.test("items, titles and contexts", async () => {
      await setMenu({ enabled: true, disabledItems: ["copyMarkdown"] });
      await poll(async () => (await menuItems()).length === 11);
      await setMenu({ enabled: true, disabledItems: [] });
      await poll(async () => (await menuItems()).length === 12);
      const items = await menuItems();
      assert.deepEqual(
        items.map(({ id, parentId, title, contexts, error }) => ({
          id,
          parentId,
          title,
          contexts,
          error,
        })),
        [
          [MENU.parent, undefined, "OpenBrowserAgent", ["all", "tab"]],
          [MENU.ask, "Ask about this page", NOT_SELECTION],
          [MENU.askSelection, 'Ask about "%s"', ["selection"]],
          [MENU.translateSelection, 'Translate "%s"', ["selection"]],
          [MENU.translatePage, "Translate this page", ["all", "tab"]],
          [MENU.translateSubtitles, "Translate subtitles", ["video"]],
          [MENU.searchPage, "Search the web about this page", NOT_SELECTION],
          [MENU.searchSelection, 'Search the web for "%s"', ["selection"]],
          [MENU.copyMarkdown, "Copy as Markdown", NOT_SELECTION],
          [
            contextMenuSkillId("page", "summarize"),
            "Summarize this page",
            NOT_SELECTION,
          ],
          [
            contextMenuSkillId("selection", "summarize"),
            "Summarize the selected text",
            ["selection"],
          ],
          [
            contextMenuSkillId("link", "summarize"),
            "Summarize linked page",
            ["link"],
          ],
        ].map((entry) =>
          entry.length === 4
            ? {
                id: entry[0],
                parentId: entry[1],
                title: entry[2],
                contexts: entry[3],
                error: undefined,
              }
            : {
                id: entry[0],
                parentId: MENU.parent,
                title: entry[1],
                contexts: entry[2],
                error: undefined,
              },
        ),
      );
    });

    await t.test("titles follow the language setting", async () => {
      await options.call(() => chrome.storage.local.set({ language: "zh-CN" }));
      await poll(async () =>
        (await menuItems()).some((item) => item.title === "总结此页面"),
      );
      await options.call(() => chrome.storage.local.set({ language: "en-US" }));
      await poll(async () =>
        (await menuItems()).some(
          (item) => item.title === "Summarize this page",
        ),
      );
    });

    await t.test("turned off in settings, the menu goes", async () => {
      await setMenu({ enabled: false, disabledItems: [] });
      await poll(async () => (await menuItems()).length === 0);
      await setMenu({ enabled: true, disabledItems: [] });
      await poll(async () => (await menuItems()).length === 12);
    });

    let panel;
    await t.test("smart bar: AI search instead of Summarize", async () => {
      await poll(async () => {
        await selectText(page, "#text");
        return (await barState(page)) === "toolbar";
      });
      assert.deepEqual(
        await inSmartBar(page, (root) =>
          [...root.querySelectorAll('[role="toolbar"] button')]
            .map((button) => button.ariaLabel)
            .filter((label) => label !== "Smart bar options"),
        ),
        ["Ask in side panel", "Explain", "Translate", "AI search", "Copy"],
      );
      const count = promptCount();
      await clickInBar(page, '[aria-label="AI search"]');
      panel = await browser.attach(
        (item) => item === extensionUrl("sidepanel.html"),
      );
      const prompt = await nextPrompt(count);
      assert.match(
        prompt,
        /Search the web about the selected text in the message context/,
      );
      assert.match(
        prompt,
        new RegExp(
          `<selected_text>\\\\n<tab_id>${tabId}</tab_id>[\\s\\S]*<text>The quick brown fox jumps over the lazy dog\\.</text>\\\\n</selected_text>`,
        ),
      );
      assert.match(
        prompt,
        /<message>\\nSearch the web about the selected text\\n<\/message>/,
      );
      assert.match(prompt, /Reply in American English\./);
      assert.match(prompt, new RegExp(`<tab_id>${tabId}</tab_id>`));
      assert.deepEqual(
        await poll(() =>
          panel.call(() => {
            const message = [...document.querySelectorAll(".message.user")].at(
              -1,
            );
            const pill = message?.querySelector(
              ".sent-context-pills [data-kind='text']",
            );
            return (
              pill && {
                bubble: message.querySelector(".user-bubble").textContent,
                pill: pill.textContent,
              }
            );
          }),
        ),
        {
          bubble: "Search the web about the selected text",
          pill: "The quick brown fox jumps over the lazy dog.",
        },
      );
      assert.equal(
        await sentPillTooltip(panel),
        "The quick brown fox jumps over the lazy dog.",
      );
    });

    const requests = [
      [
        "Summarize this page",
        { menuItemId: contextMenuSkillId("page", "summarize") },
        /Use the \\"summarize\\" skill on the page the user is viewing \(tab \d+: \W+Menu page\W+ at/,
      ],
      [
        "Search the web about this page",
        { menuItemId: MENU.searchPage },
        /Search the web for information related to the page/,
      ],
      [
        "Search the web for the selection",
        { menuItemId: MENU.searchSelection, selectionText: "lazy dog" },
        /<text>lazy dog<\/text>[\s\S]*Search the web about the selected text in the message context/,
      ],
      [
        "Summarize linked page",
        {
          menuItemId: contextMenuSkillId("link", "summarize"),
          linkUrl: url("/linked"),
        },
        /Use the \\"summarize\\" skill on the linked page at http:\/\/127\.0\.0\.1:\d+\/linked/,
      ],
    ];
    for (const [name, info, expected] of requests)
      await t.test(`${name}: sent to the agent at once`, async () => {
        const count = promptCount();
        await click({ parentMenuItemId: MENU.parent, ...info });
        const prompt = await nextPrompt(count);
        assert.match(prompt, expected);
        assert.match(prompt, /<request_instructions>/);
      });

    await t.test(
      "Ask: page and selected text attached, composer empty and focused, nothing sent",
      async () => {
        const count = promptCount();
        await click({
          menuItemId: MENU.ask,
          parentMenuItemId: MENU.parent,
          selectionText: "brown fox",
        });
        const cards = () =>
          panel.call(() =>
            [...document.querySelectorAll(".context-strip .context-card")].map(
              (card) => card.querySelector("strong").textContent,
            ),
          );
        await poll(async () => {
          const ready = await panel.call(
            () =>
              document.activeElement ===
              document.querySelector(".composer-box textarea"),
          );
          return ready && (await cards()).includes("brown fox");
        });
        assert.deepEqual(await cards(), ["Menu page", "brown fox"]);
        assert.equal(
          await panel.call(
            () => document.querySelector(".composer-box textarea").value,
          ),
          "",
        );
        assert.equal(promptCount(), count);

        await submitComposer(panel, "What is it?");
        const prompt = await nextPrompt(count);
        assert.match(
          prompt,
          /<selected_text>[\s\S]*<text>brown fox<\/text>[\s\S]*<message>\\nWhat is it\?\\n<\/message>/,
        );
        await poll(() =>
          panel.call(
            () =>
              !![...document.querySelectorAll(".message.user")]
                .at(-1)
                ?.querySelector(".sent-context-pills [data-kind='text']")
                ?.textContent.startsWith("brown fox"),
          ),
        );
        assert.equal(await sentPillTooltip(panel), "brown fox");
        assert.equal(
          await panel.call(
            () =>
              document.querySelectorAll(".context-strip .context-card").length,
          ),
          0,
        );
      },
    );

    await t.test(
      "Copy as Markdown puts Markdown on the clipboard",
      async () => {
        const origin = new URL(pageUrl).origin;
        await browser.browser.send("Browser.grantPermissions", {
          origin,
          permissions: ["clipboardReadWrite", "clipboardSanitizedWrite"],
        });
        await page.send("Page.bringToFront");
        await clickAt(page, { x: 30, y: 200 }, { button: "right" });
        await click({
          menuItemId: MENU.copyMarkdown,
          parentMenuItemId: MENU.parent,
        });
        const text = await poll(async () => {
          const value = await page.call(() =>
            navigator.clipboard.readText().catch(() => ""),
          );
          return value.includes("Release notes") && value;
        });
        assert.equal(
          text,
          `# Release notes\n\n<${pageUrl}>\n\nThe quick brown fox jumps over the lazy dog.\n\nRead the [full story](${origin}/linked) for **details**.`,
        );
        await poll(async () => {
          const { root } = await page.send("DOM.getDocument", {
            depth: -1,
            pierce: true,
          });
          return JSON.stringify(root).includes("Copied as Markdown");
        });
      },
    );

    await t.test("Copy as Markdown says so where it can't copy", async () => {
      const other = await browser.open("chrome://version/");
      const otherId = await worker.call(
        async () =>
          (await chrome.tabs.query({ url: "chrome://version/" }))[0].id,
      );
      await worker.call(
        async ({ tabId, menuItemId, parentMenuItemId }) => {
          const tab = await chrome.tabs.get(tabId);
          chrome.contextMenus.onClicked.dispatch(
            {
              menuItemId,
              parentMenuItemId,
              editable: false,
              frameId: 0,
              pageUrl: tab.url,
            },
            tab,
          );
        },
        {
          tabId: otherId,
          menuItemId: MENU.copyMarkdown,
          parentMenuItemId: MENU.parent,
        },
      );
      await poll(() =>
        worker.call(
          async (tabId) =>
            (await chrome.action.getBadgeText({ tabId })) === "!" &&
            (await chrome.action.getTitle({ tabId })).includes(
              "Can't copy this page",
            ),
          otherId,
        ),
      );
      other.close();
    });

    await t.test(
      "Translate on a selection runs the smart bar's Translate, also with the bar off",
      async () => {
        await setPreferences({ smartBar: { enabled: false } });
        await page.send("Page.bringToFront");
        await selectText(page, "#text");
        await click({
          menuItemId: MENU.translateSelection,
          parentMenuItemId: MENU.parent,
          selectionText: "The quick brown fox jumps over the lazy dog.",
        });
        await poll(
          async () => (await resultText(page)) === "Answer from the fixture.",
        );
        assert.match(prompts.at(-1), /Translate the text below/);
      },
    );
  } finally {
    await session.close();
  }
});

const LATEST_TEXT_PILL =
  ".message.user.latest-user .sent-context-pills [data-kind='text']";

async function sentPillTooltip(panel) {
  await poll(() =>
    panel.call(() => {
      const reply = [...document.querySelectorAll(".message")]
        .at(-1)
        ?.querySelector(".assistant-text");
      return (
        !!reply &&
        !reply.classList.contains("streaming") &&
        !document.querySelector(".stop-button, .typing-indicator")
      );
    }),
  );
  await settled(panel);
  const point = await elementCenter(panel, LATEST_TEXT_PILL);
  return hoverTooltip(panel, point, { timeoutMs: 15000 });
}
