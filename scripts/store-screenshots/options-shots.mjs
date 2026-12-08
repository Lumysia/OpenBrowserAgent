import {
  FRAME,
  SETTINGS,
  capture,
  click,
  delay,
  extensionUrl,
  launch,
  poll,
  size,
  useLocale,
  zoomTab,
} from "./browser.mjs";
import { OPTIONS_ROUTE } from "../../src/shared/config.ts";
import { movePointer } from "../../tests/cdp-input.mjs";
import { seedOptions } from "./seed.mjs";

const MARGIN = 16;

export const OPTIONS_SHOTS = [
  {
    name: "agents",
    route: OPTIONS_ROUTE.agents,
    triggers: [
      "#agent-general-agent .ui-accordion-trigger",
      ".agent-tools-accordion .ui-accordion-trigger",
    ],
    fit: "tools",
  },
  {
    name: "providers",
    route: OPTIONS_ROUTE.providers,
    expand: (demo) => demo.providers.main,
    fit: "card",
  },
];

function fitFrame(page, fit) {
  return page.call(
    ({ fit, margin }) => {
      const height = window.innerHeight;
      const scroller = document.querySelector(".ui-scroll-area-viewport");
      const card = document
        .querySelector(".ui-accordion-trigger[data-state=open]")
        ?.closest(".ui-accordion-item");
      if (!scroller || !card) return ["expanded card not found"];
      const visible = (element) => element.getBoundingClientRect().height > 0;
      const lastBelow = (elements) =>
        elements
          .filter(visible)
          .sort(
            (a, b) =>
              a.getBoundingClientRect().bottom -
              b.getBoundingClientRect().bottom,
          )
          .at(-1);
      const target = {
        tools: () => scroller.querySelector(".agent-tools-accordion"),
        card: () =>
          lastBelow([...card.querySelectorAll("button, input, textarea")]),
      }[fit]();
      const heading = scroller.querySelector("h1, h2");
      const bottom = target.getBoundingClientRect().bottom + margin;
      const limit = heading
        ? Math.max(0, heading.getBoundingClientRect().top - margin / 2)
        : Infinity;
      scroller.scrollTo(
        0,
        fit === "tools"
          ? scroller.scrollTop + target.getBoundingClientRect().top - margin / 2
          : Math.min(Math.max(0, bottom - height), limit),
      );
      const targetBottom = target.getBoundingClientRect().bottom;
      const cut = (element) => {
        const rect = element.getBoundingClientRect();
        return (
          rect.height > 0 &&
          (element === target || !element.contains(target)) &&
          rect.top < targetBottom &&
          ((rect.top < 0 && rect.bottom > 0) ||
            (rect.top < height && rect.bottom > height))
        );
      };
      return [
        ...scroller.querySelectorAll(
          ".ui-card, .ui-accordion-item, h1, h2, h3, p, label, button, input, textarea",
        ),
      ]
        .filter(cut)
        .map(
          (element) =>
            `cut by the frame: ${element.textContent.trim().slice(0, 60) || element.className}`,
        );
    },
    { fit, margin: MARGIN },
  );
}

export async function optionsShots(demo) {
  const chromium = await launch(demo.locale);
  try {
    const page = await chromium.open(extensionUrl(chromium, "options.html"));
    await size(page, FRAME);
    await zoomTab(page, SETTINGS.zoom);
    await useLocale(page, demo.locale);
    await seedOptions(page, demo);
    await poll(() =>
      page.call(() => !!document.querySelector(".ui-scroll-area-viewport")),
    );
    await delay(1500);
    const shots = [];
    for (const item of OPTIONS_SHOTS) {
      await page.call((route) => (location.hash = `#${route}`), item.route);
      await delay(1200);
      if (item.triggers) {
        for (const trigger of item.triggers) {
          await click(page, trigger);
          await delay(600);
        }
      } else await click(page, ".ui-accordion-trigger", item.expand(demo));
      await delay(1000);
      const warnings = await fitFrame(page, item.fit);
      await movePointer(page, { x: FRAME.width - 1, y: FRAME.height - 1 });
      await page.call(() => document.activeElement?.blur());
      await delay(800);
      shots.push({ name: item.name, png: await capture(page), warnings });
    }
    return shots;
  } finally {
    await chromium.close();
  }
}
