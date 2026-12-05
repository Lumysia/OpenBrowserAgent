import { PAGE_TRANSLATE_ENGINE } from "../../src/shared/page-translate/settings.ts";
import { TOOLBAR_MENU_PAGE } from "../../src/shared/side-panel.ts";
import { movePointer } from "../../tests/cdp-input.mjs";
import { providerFixture, reply } from "../../tests/provider-fixtures.ts";
import { hasClass, inShadowRoot } from "../../tests/shadow-roots.mjs";
import {
  FRAME,
  capture,
  click,
  delay,
  extensionUrl,
  launch,
  openDemo,
  poll,
  size,
} from "./browser.mjs";
import { DEMO_URLS, loadDemo, renderPage } from "./demo.mjs";
import { seedChat } from "./chat-shots.mjs";

const sourceLocale = (locale) => (locale === "en-US" ? "ja-JP" : "en-US");

const leaves = (value) =>
  typeof value === "string" ? [value] : Object.values(value).flatMap(leaves);

const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const CODE = /`([^`]+)`/g;
const hasCode = (text) => text.includes("`");

function demoTranslator(from, to) {
  const pairs = leaves(from.article).map((source, index) => [
    source,
    leaves(to.article)[index],
  ]);
  const withCode = pairs
    .filter(([source]) => hasCode(source))
    .map(([source, target]) => ({
      pattern: new RegExp(
        `^${source
          .split(CODE)
          .map((part, index) =>
            index % 2 ? "(\\{\\s*\\d+\\s*\\})" : escapeRegExp(part),
          )
          .join("")}$`,
      ),
      target,
    }));
  const plain = pairs
    .filter(([source]) => !hasCode(source))
    .sort(([a], [b]) => b.length - a.length);
  return (text) => {
    for (const { pattern, target } of withCode) {
      const match = text.trim().match(pattern);
      if (match) {
        const atoms = match.slice(1);
        return target.replace(CODE, () => atoms.shift());
      }
    }
    return text
      .split(/(<\s*\/?\s*b\d+\s*>|\{\s*\d+\s*\})/)
      .map((part, index) =>
        index % 2
          ? part
          : plain.reduce(
              (result, [source, target]) => result.replaceAll(source, target),
              part,
            ),
      )
      .join("");
  };
}

function pageButton(tab) {
  return inShadowRoot(
    tab,
    (root) =>
      root.shadowRootType === "closed" &&
      root.children?.some((child) => hasClass(child, "page-button-theme")),
    (root) => {
      const dock = root?.querySelector(".page-button-dock");
      if (!dock || root.getAnimations().length) return null;
      const rect = root.querySelector(".page-button").getBoundingClientRect();
      return {
        x: rect.x + rect.width / 2,
        y: rect.y + rect.height / 2,
        edge: dock.dataset.edge,
      };
    },
  );
}

async function showPageButton(tab) {
  const tucked = await poll(() => pageButton(tab));
  const inward = {
    right: { x: -6, y: 0 },
    left: { x: 6, y: 0 },
    top: { x: 0, y: 6 },
    bottom: { x: 0, y: -6 },
  }[tucked.edge];
  const point = { x: tucked.x + inward.x, y: tucked.y + inward.y };
  for (let attempt = 0; attempt < 5; attempt++) {
    await movePointer(tab, { x: FRAME.width / 2, y: FRAME.height / 2 });
    await movePointer(tab, point);
    await delay(200);
    const button = await poll(() => pageButton(tab));
    if (button.x !== tucked.x || button.y !== tucked.y) return;
    await delay(500);
  }
  throw new Error("The translate button did not slide out");
}

const userText = (body) =>
  (body.messages || [])
    .filter((message) => message.role === "user")
    .map((message) =>
      typeof message.content === "string"
        ? message.content
        : message.content.map((part) => part.text || "").join(""),
    )
    .join("\n");

export async function translateShot(demo) {
  const source = await loadDemo(sourceLocale(demo.locale));
  const translate = demoTranslator(source, demo);
  const fixture = await providerFixture((request, response) => {
    const prompt = userText(request.body);
    if (!prompt.includes("[[end]]"))
      return reply(response, request.protocol, { text: demo.ask.chatTitle });
    const items = [
      ...prompt.matchAll(/^\[\[(\d+)\]\]\n([\s\S]*?)(?=\n\[\[)/gm),
    ];
    reply(response, request.protocol, {
      text: [
        ...items.map(([, id, text]) => `[[${id}]]\n${translate(text)}`),
        "[[end]]",
      ].join("\n"),
    });
  });
  const chromium = await launch(demo.locale);
  try {
    await seedChat(chromium, fixture, demo, "general-agent", {
      pageTranslate: { engine: PAGE_TRANSLATE_ENGINE.model },
    });
    const tab = await openDemo(
      chromium,
      DEMO_URLS.article,
      await renderPage("article", source),
    );
    await size(tab, FRAME);
    const menu = await chromium.open(
      extensionUrl(chromium, TOOLBAR_MENU_PAGE.slice(1)),
      { background: true },
    );
    const host = new URL(DEMO_URLS.article).hostname;
    await poll(() =>
      menu.call(
        (host) =>
          document.querySelector(".toolbar-menu-site")?.textContent === host,
        host,
      ),
    );
    await click(menu, ".toolbar-menu-tiles .ui-toggle-tile");
    await tab.send("Page.bringToFront");
    await poll(
      () =>
        tab.call(() => {
          const blocks = [
            ...document.querySelectorAll("main :is(h1, h2, p, li, figcaption)"),
          ].filter((block) => block.getBoundingClientRect().top < innerHeight);
          return (
            blocks.length > 0 &&
            blocks.every((block) => block.querySelector("oba-translation"))
          );
        }),
      60000,
    );
    await showPageButton(tab);
    await delay(2500);
    const warnings = await tab.call(() =>
      [...document.querySelectorAll("main oba-translation")]
        .filter((element) => !element.textContent.trim())
        .map(() => "empty translation"),
    );
    return { png: await capture(tab), warnings };
  } finally {
    await chromium.close();
    await fixture.close();
  }
}
