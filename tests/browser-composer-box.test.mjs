import assert from "node:assert/strict";
import { test } from "node:test";
import { BROWSER_TEST_TIMEOUT } from "./browser-harness.mjs";
import { composerFixture } from "./browser-composer.mjs";
import { poll } from "./chromium.mjs";

function focusTransition(page, focus) {
  return page.call(async (focus) => {
    const box = document.querySelector(".composer-box");
    const area = box.querySelector("textarea");
    const style = getComputedStyle(box);
    const event = (type) =>
      new Promise((resolve) => {
        const listener = (event) => {
          if (event.target !== box || event.propertyName !== "box-shadow")
            return;
          box.removeEventListener(type, listener);
          resolve(true);
        };
        box.addEventListener(type, listener);
      });
    const before = style.boxShadow;
    const run = event("transitionrun");
    const end = event("transitionend");
    if (focus) area.focus();
    else area.blur();
    const ran = await Promise.race([
      run,
      new Promise((resolve) => setTimeout(() => resolve(false), 2000)),
    ]);
    if (!ran) return { ran, before, after: style.boxShadow };
    const transition = box
      .getAnimations()
      .find((animation) => animation.transitionProperty === "box-shadow");
    const { delay, duration } = transition.effect.getComputedTiming();
    transition.currentTime = delay + duration / 2;
    const middle = style.boxShadow;
    await end;
    return { ran, before, middle, after: style.boxShadow };
  }, focus);
}

function boxShadowDuration(page) {
  return page.call(() => {
    const style = getComputedStyle(document.querySelector(".composer-box"));
    const properties = style.transitionProperty.split(",").map((p) => p.trim());
    const durations = style.transitionDuration.split(",").map(parseFloat);
    const index = properties.lastIndexOf("box-shadow");
    return index < 0 ? 0 : durations[index % durations.length];
  });
}

test(
  "the composer's focus glow fades in and out",
  { timeout: BROWSER_TEST_TIMEOUT },
  async () => {
    const session = await composerFixture();
    try {
      await session.configure();
      const { page } = session;
      await poll(() =>
        page.call(() => !!document.querySelector(".composer-box textarea")),
      );
      await page.call(() =>
        document.querySelector(".composer-box textarea").blur(),
      );
      assert.ok((await boxShadowDuration(page)) >= 0.2);
      for (const focus of [true, false]) {
        const shadow = await focusTransition(page, focus);
        assert.ok(
          shadow.ran,
          `box-shadow transitions on ${focus ? "focus" : "blur"}`,
        );
        assert.notEqual(shadow.before, shadow.after);
        assert.notEqual(shadow.middle, shadow.before);
        assert.notEqual(shadow.middle, shadow.after);
      }
      await page.send("Emulation.setEmulatedMedia", {
        features: [{ name: "prefers-reduced-motion", value: "reduce" }],
      });
      assert.ok((await boxShadowDuration(page)) <= 0.001);
    } finally {
      await session.close();
    }
  },
);

test(
  "the composer is frosted glass, solid with reduced transparency",
  { timeout: BROWSER_TEST_TIMEOUT },
  async () => {
    const session = await composerFixture();
    try {
      await session.configure();
      const { page } = session;
      await poll(() =>
        page.call(() => !!document.querySelector(".composer-box textarea")),
      );
      const look = () =>
        page.call(() => {
          const style = getComputedStyle(
            document.querySelector(".composer-box"),
          );
          const probe = document.createElement("i");
          probe.style.color = "var(--field)";
          document.body.append(probe);
          const field = getComputedStyle(probe).color;
          probe.remove();
          return {
            backdrop: style.backdropFilter,
            solid: style.backgroundColor === field,
          };
        });
      const glass = await look();
      assert.match(glass.backdrop, /blur\(/);
      assert.equal(glass.solid, false);
      await page.send("Emulation.setEmulatedMedia", {
        features: [{ name: "prefers-reduced-transparency", value: "reduce" }],
      });
      const reduced = await poll(async () => {
        const value = await look();
        return value.solid && value;
      });
      assert.equal(reduced.backdrop, "none");
    } finally {
      await session.close();
    }
  },
);

test(
  "the empty composer is two lines tall and grows with the text up to its cap",
  { timeout: BROWSER_TEST_TIMEOUT },
  async () => {
    const session = await composerFixture();
    try {
      await session.configure();
      const { page } = session;
      await poll(() =>
        page.call(() => !!document.querySelector(".composer-box textarea")),
      );
      const fill = (text) =>
        page.call((text) => {
          const area = document.querySelector(".composer-box textarea");
          const set = Object.getOwnPropertyDescriptor(
            HTMLTextAreaElement.prototype,
            "value",
          ).set;
          set.call(area, text);
          area.dispatchEvent(new Event("input", { bubbles: true }));
        }, text);
      const size = () =>
        page.call(async () => {
          const area = document.querySelector(".composer-box textarea");
          await Promise.all(
            area.getAnimations().map((animation) => animation.finished),
          );
          return {
            height: area.getBoundingClientRect().height,
            scrolls: area.scrollHeight > area.clientHeight + 1,
            max: parseFloat(getComputedStyle(area).maxHeight),
          };
        });
      const lines = (count) =>
        Array.from({ length: count }, (_, index) => `line ${index + 1}`).join(
          "\n",
        );

      const empty = await size();
      await fill(lines(2));
      assert.equal((await size()).height, empty.height);
      await fill(lines(3));
      const three = await size();
      assert.ok(three.height > empty.height, JSON.stringify([empty, three]));
      assert.equal(three.scrolls, false);
      await fill(lines(40));
      const long = await size();
      assert.equal(long.height, long.max);
      assert.equal(long.scrolls, true);
      await fill("");
      assert.equal((await size()).height, empty.height);

      assert.deepEqual(
        await page
          .call(() => {
            const composer = document.querySelector(".composer");
            const box = document.querySelector(".composer-box");
            return [
              box.getBoundingClientRect().top -
                composer.getBoundingClientRect().top,
              parseFloat(getComputedStyle(composer).paddingTop),
            ];
          })
          .then(([gap, padding]) => gap === padding),
        true,
      );
    } finally {
      await session.close();
    }
  },
);
