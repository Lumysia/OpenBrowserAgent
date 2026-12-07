import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { ensureTaskDevice } from "../src/background/tasks/device";
import { browserNameFrom } from "../src/shared/browser-name";
import { storage } from "../src/shared/storage";
import {
  DEVICE_AGE,
  devicePlace,
  keptDevices,
  pickableDevices,
} from "../src/shared/tasks/devices";
import { moveTaskHere } from "../src/shared/tasks/edit";
import { idleReason } from "../src/shared/tasks/lifecycle";
import { approvalOf } from "../src/shared/tasks/approval";
import type { ScheduledTask, TaskDevice } from "../src/shared/tasks/types";
import { installChrome } from "./fake-chrome";
import { task } from "./task-scheduler-env";

const DAY = 24 * 60 * 60_000;
const NOW = Date.UTC(2026, 11, 7, 12);
const HERE = "8fbb1111-aaaa";

const seen = (id: string, days: number, name = `name ${id}`): TaskDevice => ({
  id,
  name,
  seenAt: NOW - days * DAY,
});

const usedBy = (...ids: string[]): ScheduledTask[] =>
  ids.map((deviceId, index) => task({ id: `t${index}`, deviceId }));

const ids = (devices: TaskDevice[]) => devices.map((device) => device.id);

test("the picker lists this device, devices tasks use and devices seen in the last few days", () => {
  const devices = [
    seen("old-unused", 40),
    seen("recent", 2),
    seen("old-used", 20),
    seen("almost-quiet", 2.9),
    seen("two-weeks", 14),
    seen(HERE, 0),
  ];
  assert.deepEqual(
    ids(pickableDevices(devices, usedBy("old-used"), HERE, NOW)),
    [HERE, "recent", "almost-quiet", "old-used"],
  );
});

test("this device stays listed however long ago it was seen", () => {
  assert.deepEqual(
    ids(pickableDevices([seen(HERE, 90), seen("recent", 1)], [], HERE, NOW)),
    [HERE, "recent"],
  );
});

test("devices unseen for a month and unused are dropped; used ones and this one stay", () => {
  const devices = [
    seen(HERE, 45),
    seen("gone", 31),
    seen("used", 400),
    seen("quiet", 29),
  ];
  assert.deepEqual(ids(keptDevices(devices, usedBy("used"), HERE, NOW)), [
    HERE,
    "used",
    "quiet",
  ]);
  assert.equal(DEVICE_AGE.keepMs, 30 * DAY);
});

test("a task's place is here, on a device seen lately, or on one that went quiet", () => {
  const devices = [
    seen("away", 2, "Edge · Windows · 21D9"),
    seen("quiet", 9.6),
  ];
  assert.deepEqual(devicePlace(HERE, devices, HERE, NOW), { kind: "here" });
  assert.deepEqual(devicePlace("away", devices, HERE, NOW), {
    kind: "online",
    name: "Edge · Windows · 21D9",
  });
  assert.deepEqual(devicePlace("quiet", devices, HERE, NOW), {
    kind: "offline",
    name: "name quiet",
    days: 9,
  });
  const edge = [seen("a", 3), seen("b", 3 - 1 / 1440)];
  assert.deepEqual(devicePlace("a", edge, HERE, NOW), {
    kind: "offline",
    name: "name a",
    days: 3,
  });
  assert.equal(devicePlace("b", edge, HERE, NOW).kind, "online");
  assert.deepEqual(devicePlace("0123456789", [], HERE, NOW), {
    kind: "online",
    name: "01234567",
  });
});

test("the browser comes from what the browser reports", () => {
  const brands = (...names: string[]) => ({
    brands: names.map((brand) => ({ brand })),
  });
  assert.equal(
    browserNameFrom(brands("Not.A/Brand", "Chromium", "Google Chrome")),
    "Chrome",
  );
  assert.equal(
    browserNameFrom(brands("Microsoft Edge", "Not;A=Brand", "Chromium")),
    "Edge",
  );
  assert.equal(
    browserNameFrom(brands("Chromium", "Brave", "Not_A Brand")),
    "Brave",
  );
  assert.equal(
    browserNameFrom(brands("Not A(Brand", "Chromium", "Opera")),
    "Opera",
  );
  assert.equal(browserNameFrom(brands("Chromium", "Not/A)Brand")), "Chromium");
  assert.equal(
    browserNameFrom({ reported: "Firefox", build: "firefox" }),
    "Firefox",
  );
  assert.equal(browserNameFrom({ build: "safari" }), "Safari");
  assert.equal(browserNameFrom({ ...brands("Not A;Brand") }), undefined);
  assert.equal(browserNameFrom({}), undefined);
});

const realNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");

function reportBrowser(...brands: string[]) {
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: { userAgentData: { brands: brands.map((brand) => ({ brand })) } },
  });
}

beforeEach(async () => {
  installChrome({
    runtime: { getPlatformInfo: async () => ({ os: "mac" }) },
  });
  await storage.taskDeviceId.set(HERE);
});

afterEach(() => {
  if (realNavigator)
    Object.defineProperty(globalThis, "navigator", realNavigator);
});

test("this device lists itself under its browser, system and id", async () => {
  reportBrowser("Not.A/Brand", "Chromium", "Google Chrome");
  assert.equal(await ensureTaskDevice(NOW), HERE);
  assert.deepEqual(await storage.taskDevices.get(), [
    { id: HERE, name: "Chrome · macOS · 8FBB", seenAt: NOW },
  ]);
});

test("a name from before browsers were named is refreshed; a name anyone chose stays", async () => {
  reportBrowser("Chromium", "Microsoft Edge");
  await storage.taskDevices.replace([seen(HERE, 0, "macOS · 8FBB")]);
  await ensureTaskDevice(NOW);
  assert.equal(
    (await storage.taskDevices.get())[0].name,
    "Edge · macOS · 8FBB",
  );

  await storage.taskDevices.replace([seen(HERE, 3, "Work laptop")]);
  await ensureTaskDevice(NOW);
  const [mine] = await storage.taskDevices.get();
  assert.equal(mine.name, "Work laptop");
  assert.equal(mine.seenAt, NOW);
});

test("refreshing its own entry prunes devices nothing uses and nobody has seen for a month", async () => {
  await storage.tasks.replace(usedBy("quiet-but-used"));
  await storage.taskDevices.replace([
    seen(HERE, 2),
    seen("long-gone", 45),
    seen("quiet-but-used", 100),
    seen("seen-lately", 20),
  ]);
  await ensureTaskDevice(NOW);
  const left = await storage.taskDevices.get();
  assert.deepEqual(
    ids(left).sort(),
    [HERE, "quiet-but-used", "seen-lately"].sort(),
  );
  assert.equal(left.find((device) => device.id === HERE)?.seenAt, NOW);
});

test("nothing is pruned while its own entry is fresh, or when this device was away itself", async () => {
  await storage.taskDevices.replace([seen(HERE, 0.2), seen("long-gone", 45)]);
  await ensureTaskDevice(NOW);
  assert.deepEqual(ids(await storage.taskDevices.get()), [HERE, "long-gone"]);

  await storage.taskDevices.replace([seen(HERE, 12), seen("long-gone", 45)]);
  await ensureTaskDevice(NOW);
  const left = await storage.taskDevices.get();
  assert.deepEqual(ids(left), [HERE, "long-gone"]);
  assert.equal(left[0].seenAt, NOW);
});

test("moving a task here changes only its device and leaves the approval as it was", async () => {
  const mine = task({ id: "mine", deviceId: "gone" });
  const waiting = task({ id: "waiting", deviceId: "gone" });
  await storage.tasks.replace([mine, waiting]);
  await storage.taskStates.set({
    mine: { failures: 0, approved: approvalOf(mine, 5) },
  });
  const states = await storage.taskStates.get();
  const moved = await moveTaskHere("mine");
  await moveTaskHere("waiting");
  assert.equal(moved?.deviceId, HERE);
  assert.ok(moved && moved.updatedAt > mine.updatedAt);
  assert.deepEqual(
    { ...moved, deviceId: "", updatedAt: 0 },
    {
      ...mine,
      deviceId: "",
      updatedAt: 0,
    },
  );
  assert.deepEqual(await storage.taskStates.get(), states);
  const context = { deviceId: HERE, allPaused: false };
  const [first, second] = await storage.tasks.get();
  assert.equal(idleReason(first, states.mine, context), undefined);
  assert.equal(idleReason(second, { failures: 0 }, context), "needsOk");
  assert.equal(await moveTaskHere("missing"), undefined);
});
