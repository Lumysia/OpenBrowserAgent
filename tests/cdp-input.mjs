import { poll } from "./chromium.mjs";

export async function pointerScale(page) {
  await page.call(() => {
    window.__obaPointerProbe = null;
    addEventListener(
      "mousemove",
      (event) => (window.__obaPointerProbe ??= event.clientX),
      { once: true },
    );
  });
  await page.send("Input.dispatchMouseEvent", {
    type: "mouseMoved",
    x: 100,
    y: 1,
  });
  return (await poll(() => page.call(() => window.__obaPointerProbe))) / 100;
}

const mouse = (page, type, { x, y }, { scale = 1, ...rest } = {}) =>
  page.send("Input.dispatchMouseEvent", {
    type,
    x: x / scale,
    y: y / scale,
    ...rest,
  });

export async function elementCenter(
  page,
  selector,
  { text, exact = false } = {},
) {
  let waiting = "";
  const found = await poll(async () => {
    const result = await page.call(
      async ({ selector, text, exact }) => {
        const element = [...document.querySelectorAll(selector)].find(
          (item) =>
            !text ||
            (exact
              ? item.textContent.trim() === text
              : item.textContent.includes(text)),
        );
        if (!element) return { waiting: "no such element" };
        if (element.disabled) return { waiting: "disabled" };
        const moving = document.getAnimations().find((animation) => {
          const target = animation.effect?.target;
          return (
            animation.playState === "running" &&
            animation.effect.getComputedTiming().endTime !== Infinity &&
            target?.contains?.(element)
          );
        });
        if (moving)
          return {
            waiting: `animating ${moving.animationName || moving.transitionProperty} on ${String(moving.effect.target.className || moving.effect.target.tagName).slice(0, 60)} at ${Math.round(moving.currentTime)} of ${moving.effect.getComputedTiming().endTime} ms${document.hidden ? ", page hidden" : ""}`,
          };
        element.scrollIntoView({ block: "nearest" });
        const rect = element.getBoundingClientRect();
        const point = {
          x: rect.x + rect.width / 2,
          y: rect.y + rect.height / 2,
        };
        const hit = document.elementFromPoint(point.x, point.y);
        if (!hit || !element.contains(hit))
          return {
            waiting: `covered by ${hit ? hit.outerHTML.slice(0, 120) : "nothing"}`,
          };
        if (!document.hidden)
          await new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          );
        const after = element.getBoundingClientRect();
        return after.x === rect.x && after.y === rect.y
          ? { point }
          : { waiting: "moving" };
      },
      { selector, text, exact },
    );
    waiting = result.waiting || "";
    return result.point;
  }).catch((error) => {
    throw new Error(
      `${error.message}: ${selector}${text ? ` "${text}"` : ""} ${waiting}`,
    );
  });
  return found;
}

export async function click(page, point, { scale, button = "left" } = {}) {
  for (const type of ["mousePressed", "mouseReleased"])
    await mouse(page, type, point, { scale, button, clickCount: 1 });
}

export async function clickElement(
  page,
  selector,
  { text, exact, scale } = {},
) {
  const hidden = await page.call(() => document.hidden);
  const point = await elementCenter(page, selector, { text, exact });
  if (!hidden) await mouse(page, "mouseMoved", point, { scale });
  await click(page, point, { scale });
}

export function movePointer(page, point, { scale } = {}) {
  return mouse(page, "mouseMoved", point, { scale });
}

export async function hover(page, point, { scale } = {}) {
  await mouse(page, "mouseMoved", { x: 1, y: 1 }, { scale });
  for (const dx of [-8, -4, 0])
    await mouse(page, "mouseMoved", { ...point, x: point.x + dx }, { scale });
}

export async function drag(page, from, to) {
  const at = (type, { x, y }, buttons) =>
    page.send("Input.dispatchMouseEvent", {
      type,
      x,
      y,
      button: "left",
      buttons,
      clickCount: 1,
    });
  await at("mousePressed", from, 1);
  await at("mouseMoved", { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 }, 1);
  await at("mouseMoved", to, 1);
  await at("mouseReleased", to, 0);
}

const KEY_CODES = {
  Backspace: 8,
  Tab: 9,
  Enter: 13,
  Escape: 27,
  " ": 32,
  End: 35,
  Home: 36,
  ArrowLeft: 37,
  ArrowUp: 38,
  ArrowRight: 39,
  ArrowDown: 40,
  Delete: 46,
};

export const MODIFIERS = { alt: 1, ctrl: 2, meta: 4, shift: 8 };

export async function pressKey(page, key, { modifiers = 0, commands } = {}) {
  const letter = /^[a-z]$/i.test(key);
  const event = {
    key,
    code: letter ? `Key${key.toUpperCase()}` : key === " " ? "Space" : key,
    windowsVirtualKeyCode: letter
      ? key.toUpperCase().charCodeAt(0)
      : KEY_CODES[key],
    modifiers,
  };
  await page.send("Input.dispatchKeyEvent", {
    ...event,
    type: "rawKeyDown",
    ...(commands ? { commands } : {}),
  });
  await page.send("Input.dispatchKeyEvent", { ...event, type: "keyUp" });
}

export async function typeText(page, text, selector) {
  if (selector)
    await page.call(
      (selector) => document.querySelector(selector).focus(),
      selector,
    );
  await page.send("Input.insertText", { text });
}

export async function hoverTooltip(page, point, { timeoutMs = 5000 } = {}) {
  await movePointer(page, { x: 2, y: 2 });
  await movePointer(page, { x: 1, y: 1 });
  await poll(() =>
    page.call(() => !document.querySelector('[role="tooltip"]')),
  );
  await hover(page, point);
  return poll(
    () =>
      page.call(() => document.querySelector('[role="tooltip"]')?.textContent),
    timeoutMs,
  ).catch(() => "none");
}
