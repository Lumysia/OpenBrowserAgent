import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, readFile, realpath, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { OPTIONS_HASH } from "../src/shared/config.ts";
import { STORAGE_KEYS } from "../src/shared/storage-keys.ts";
import { dieWithParent, leaseProfile } from "./chromium-cleanup.mjs";

export const HEADED = process.env.OBA_HEADLESS !== "1";

const LAUNCH_TIMEOUT_MS = 60000;

const CHROMIUM_NAMES = [
  "chromium",
  "chromium-browser",
  "google-chrome",
  "google-chrome-stable",
];

function chromiumPath() {
  if (process.env.CHROMIUM) return process.env.CHROMIUM;
  for (const name of CHROMIUM_NAMES)
    try {
      return execFileSync("which", [name], { encoding: "utf8" }).trim();
    } catch {}
  throw new Error(
    `No Chromium found: set CHROMIUM or install one of ${CHROMIUM_NAMES.join(", ")}.`,
  );
}

async function unpackedExtensionId(directory) {
  const { key } = JSON.parse(
    await readFile(join(directory, "manifest.json"), "utf8"),
  );
  const source = key ? Buffer.from(key, "base64") : await realpath(directory);
  return createHash("sha256")
    .update(source)
    .digest("hex")
    .slice(0, 32)
    .replace(/./g, (digit) => String.fromCharCode(97 + parseInt(digit, 16)));
}

export async function launchExtension({
  headed = HEADED,
  args = [],
  extension = resolve(".output/chrome-mv3"),
  preferences,
  cdpTimeoutMs = 180000,
  keepWelcome = false,
} = {}) {
  const executable = chromiumPath();
  const lease = await leaseProfile();
  const { profile } = lease;
  const connections = [];
  const close = async () => {
    connections.forEach((connection) => connection.close());
    await lease.release();
  };
  let stderr = "";
  let launchError;
  let child;
  try {
    if (preferences) {
      await mkdir(resolve(profile, "Default"));
      await writeFile(
        resolve(profile, "Default/Preferences"),
        JSON.stringify(preferences),
      );
    }
    const env = Object.fromEntries(
      Object.entries(process.env).filter(([key]) => !key.startsWith("OBA_")),
    );
    const [command, ...prefix] = [...dieWithParent(), executable];
    child = lease.child = spawn(
      command,
      [
        ...prefix,
        ...(headed ? [] : ["--headless=new"]),
        "--no-sandbox",
        "--no-first-run",
        "--no-default-browser-check",
        "--disable-field-trial-config",
        "--disable-background-networking",
        "--disable-component-update",
        "--disable-sync",
        "--disable-smooth-scrolling",
        `--user-data-dir=${profile}`,
        `--disable-extensions-except=${extension}`,
        `--load-extension=${extension}`,
        "--remote-debugging-port=0",
        ...args,
        "about:blank",
      ],
      {
        env: { ...env, XDG_CONFIG_HOME: profile, XDG_CACHE_HOME: profile },
        stdio: ["ignore", "ignore", "pipe"],
        detached: true,
      },
    );
    child.on("error", (error) => {
      launchError = error;
    });
    child.stderr.on("data", (chunk) => {
      stderr = (stderr + chunk).slice(-16000);
    });
    const ws = await poll(() => {
      if (launchError || child.exitCode !== null)
        throw new Error(
          "Chromium launch failed; check CHROMIUM and DISPLAY. " +
            (/Missing X server|cannot open display|Failed to open.*display/i.test(
              stderr,
            )
              ? "The configured X display is unavailable."
              : /Authorization required|No protocol specified/i.test(stderr)
                ? "The configured X display requires authorization."
                : `Process exit code: ${child.exitCode}; spawn error: ${launchError?.code || "none"}.`),
        );
      return stderr.match(/DevTools listening on (ws:\/\/\S+)/)?.[1];
    }, LAUNCH_TIMEOUT_MS);
    const targetsUrl = `http://${new URL(ws).host}/json/list`;
    const targets = async () => (await fetch(targetsUrl)).json();
    const id = await unpackedExtensionId(extension);
    await poll(
      async () =>
        (await targets()).some(
          (target) =>
            target.type === "service_worker" &&
            target.url.startsWith(`chrome-extension://${id}/`),
        ),
      LAUNCH_TIMEOUT_MS,
      async () =>
        `no extension service worker among ${(await targets()).map((target) => `${target.type} ${target.url}`).join(", ")}`,
    );
    const connectTo = (url) => connect(url, cdpTimeoutMs);
    const browser = await connectTo(ws);
    connections.push(browser);
    if (!keepWelcome) {
      const welcome = await poll(
        async () =>
          (await targets()).find(
            (target) =>
              target.type === "page" &&
              target.url ===
                `chrome-extension://${id}/options.html${OPTIONS_HASH.welcome}`,
          ),
        LAUNCH_TIMEOUT_MS,
      );
      const setup = await connectTo(welcome.webSocketDebuggerUrl);
      await poll(
        () =>
          setup
            .call(
              (key) =>
                chrome.storage?.local?.set({ [key]: true }).then(() => true),
              STORAGE_KEYS.setupDone,
            )
            .catch(() => false),
        LAUNCH_TIMEOUT_MS,
      );
      setup.close();
      await browser.send("Target.closeTarget", { targetId: welcome.id });
    }
    const open = async (url, options = {}) => {
      const { targetId } = await browser.send("Target.createTarget", {
        ...options,
        url,
      });
      const target = await poll(async () =>
        (await targets()).find((item) => item.id === targetId),
      );
      const page = await connectTo(target.webSocketDebuggerUrl);
      connections.push(page);
      await loaded(page, url);
      return page;
    };
    const attach = async (matches, type = "page") => {
      const find = () =>
        poll(async () =>
          (await targets()).find(
            (item) => item.type === type && matches(item.url),
          ),
        );
      if (type !== "service_worker") {
        const target = await find();
        const page = await connectTo(target.webSocketDebuggerUrl);
        connections.push(page);
        await loaded(page, target.url);
        return page;
      }
      return poll(async () => {
        const worker = await connectTo((await find()).webSocketDebuggerUrl);
        const ready = await worker
          .call(() => typeof chrome !== "undefined" && !!chrome.runtime?.id)
          .catch(() => false);
        if (!ready) {
          worker.close();
          return undefined;
        }
        connections.push(worker);
        return worker;
      });
    };
    return { id, browser, open, attach, targets, close, profile };
  } catch (error) {
    await close();
    throw error;
  }
}

function loaded(page, url) {
  return poll(() =>
    page
      .call((requestedUrl) => {
        const expected = new URL(requestedUrl);
        return (
          location.href === expected.href &&
          document.readyState === "complete" &&
          (expected.protocol !== "chrome-extension:" ||
            typeof globalThis.chrome?.storage?.local?.set === "function")
        );
      }, url)
      .catch(() => false),
  );
}

export async function poll(getValue, timeoutMs = 15000, describe) {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    const value = await getValue();
    if (value) return value;
    await delay(50);
  }
  const state = describe && (await describe().catch(() => undefined));
  throw new Error(
    state ? `Browser check timed out: ${state}` : "Browser check timed out",
  );
}

export async function reload(page) {
  await page.call(() => {
    window.__obaStaleDocument = true;
  });
  await page.send("Page.reload");
  await poll(() =>
    page
      .call(
        () => !window.__obaStaleDocument && document.readyState === "complete",
      )
      .catch(() => false),
  );
}

export async function settled(page, timeoutMs = 15000) {
  await poll(
    () =>
      page.call(async () => {
        await document.fonts.ready;
        if (document.hidden) return true;
        return document
          .getAnimations()
          .every(
            (animation) =>
              animation.playState !== "running" ||
              animation.effect?.getTiming().iterations === Infinity,
          );
      }),
    timeoutMs,
  );
  await nextFrames(page);
}

export function nextFrames(page) {
  return page.call(
    () =>
      document.hidden ||
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))),
      ),
  );
}

async function connect(url, timeoutMs) {
  const socket = new WebSocket(url);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener(
      "error",
      () => reject(new Error("CDP connection failed")),
      { once: true },
    );
  });
  let id = 0;
  const pending = new Map();
  const listeners = new Map();
  socket.addEventListener("message", ({ data }) => {
    const message = JSON.parse(String(data));
    if (message.method)
      listeners
        .get(message.method)
        ?.forEach((listener) => listener(message.params));
    const waiter = pending.get(message.id);
    if (!waiter) return;
    pending.delete(message.id);
    clearTimeout(waiter.timer);
    if (message.error)
      waiter.reject(
        new Error(`CDP ${waiter.method} failed: ${message.error.message}`),
      );
    else waiter.resolve(message.result);
  });
  const disconnect = () => {
    for (const waiter of pending.values()) {
      clearTimeout(waiter.timer);
      if (waiter.method === "Page.close") waiter.resolve({});
      else waiter.reject(new Error(`CDP ${waiter.method} failed: closed`));
    }
    pending.clear();
  };
  socket.addEventListener("close", disconnect);
  const send = (method, params = {}) =>
    new Promise((resolve, reject) => {
      if (socket.readyState !== WebSocket.OPEN) {
        reject(new Error(`CDP ${method} failed: closed`));
        return;
      }
      const current = ++id;
      const timer = setTimeout(() => {
        pending.delete(current);
        reject(new Error(`CDP ${method} timed out`));
      }, timeoutMs);
      pending.set(current, { resolve, reject, timer, method });
      socket.send(JSON.stringify({ id: current, method, params }));
    });
  return {
    send,
    on(method, listener) {
      listeners.set(method, [...(listeners.get(method) || []), listener]);
    },
    async call(fn, argument) {
      const result = await send("Runtime.evaluate", {
        expression: `(${fn.toString()})(${JSON.stringify(argument) ?? "undefined"})`,
        awaitPromise: true,
        returnByValue: true,
      });
      if (result.exceptionDetails) {
        const details = result.exceptionDetails;
        const name = details.exception?.className;
        const safeName = [
          "Error",
          "TypeError",
          "ReferenceError",
          "SyntaxError",
        ].includes(name)
          ? name
          : "OtherError";
        throw new Error(
          `Extension evaluation failed: ${JSON.stringify({ name: safeName, line: details.lineNumber, column: details.columnNumber })}`,
        );
      }
      return result.result?.value;
    },
    close() {
      disconnect();
      socket.close();
    },
  };
}
