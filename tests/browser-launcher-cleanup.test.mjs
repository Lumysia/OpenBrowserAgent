import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { mkdtemp, mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import { processTable, sweepStaleProfiles } from "./chromium-cleanup.mjs";
import { launchExtension, poll } from "./chromium.mjs";

const HARNESS_URL = pathToFileURL(join(import.meta.dirname, "chromium.mjs"));
const LAUNCH_AND_REPORT = `
  const { launchExtension } = await import(${JSON.stringify(HARNESS_URL.href)});
  const browser = await launchExtension({ headed: false });
  console.log(browser.profile);
  setInterval(() => {}, 1000);
`;

const running = (profile) =>
  processTable().filter(({ args }) => args.includes(profile));

const gone = (profile) =>
  poll(() => !existsSync(profile) && running(profile).length === 0, 20000);

async function startLauncher() {
  const launcher = spawn(
    process.execPath,
    ["--import", "tsx", "--input-type=module", "-e", LAUNCH_AND_REPORT],
    { stdio: ["ignore", "pipe", "inherit"] },
  );
  let output = "";
  launcher.stdout.on("data", (chunk) => (output += chunk));
  const profile = await poll(() => output.trim().split("\n")[0], 60000);
  assert.ok(running(profile).length > 0);
  return { launcher, profile };
}

test("a normal close leaves no browser and no profile", async () => {
  const browser = await launchExtension({ headed: false });
  assert.ok(running(browser.profile).length > 0);
  await browser.close();
  assert.equal(existsSync(browser.profile), false);
  assert.deepEqual(running(browser.profile), []);
});

test("SIGTERM of the test process takes its browser and profile along", async () => {
  const { launcher, profile } = await startLauncher();
  const exited = once(launcher, "exit");
  launcher.kill("SIGTERM");
  await exited;
  await gone(profile);
});

test("a stale profile of a SIGKILLed launcher is swept at the next launch", async () => {
  const { launcher, profile } = await startLauncher();
  const exited = once(launcher, "exit");
  launcher.kill("SIGKILL");
  await exited;
  assert.ok(existsSync(profile));
  const next = await launchExtension({ headed: false });
  try {
    await gone(profile);
  } finally {
    await next.close();
  }
});

test("the sweep kills processes of dead owners only", async () => {
  const root = await mkdtemp(join(tmpdir(), "oba-sweep-"));
  const decoys = [];
  const decoy = async (owner) => {
    const profile = join(root, `oba-profile-${owner}-abc123`);
    await mkdir(profile);
    const child = spawn(
      process.execPath,
      ["-e", "setInterval(() => {}, 1000)", "--", `--user-data-dir=${profile}`],
      { detached: true, stdio: "ignore" },
    );
    decoys.push(child);
    await poll(() => running(profile).length > 0);
    return profile;
  };
  try {
    const finished = spawn(process.execPath, ["-e", ""]);
    await once(finished, "exit");
    const stale = await decoy(finished.pid);
    const live = await decoy(process.ppid);
    assert.deepEqual(await sweepStaleProfiles(root), [stale]);
    await gone(stale);
    assert.ok(existsSync(live));
    assert.ok(running(live).length > 0);
  } finally {
    decoys.forEach((child) => child.kill("SIGKILL"));
    await rm(root, { recursive: true, force: true });
  }
});
