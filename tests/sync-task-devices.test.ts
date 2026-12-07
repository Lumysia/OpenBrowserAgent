import assert from "node:assert/strict";
import test from "node:test";
import { ensureTaskDevice } from "../src/background/tasks/device";
import { STORAGE_KEYS } from "../src/shared/storage-keys";
import type { TaskDevice } from "../src/shared/tasks/types";
import { onDevice } from "./sync-app-fixture";
import {
  ALL_ON,
  copyOf,
  device,
  memoryServer,
  memoryTransport,
  type Device,
} from "./sync-fixtures";

const DAY = 24 * 60 * 60_000;
const NOW = 1_800_000_000_000;
const LIST = STORAGE_KEYS.taskDevices;

const listed = (id: string, days: number): TaskDevice => ({
  id,
  name: `Chrome · macOS · ${id.toUpperCase()}`,
  seenAt: NOW - days * DAY,
});

function setup() {
  const clock = { now: NOW };
  const server = memoryServer();
  const transport = memoryTransport(server);
  const a = device("deviceA", transport, clock, ALL_ON);
  const b = device("deviceB", transport, clock, ALL_ON);
  a.seed(STORAGE_KEYS.taskDeviceId, "aaaa");
  b.seed(STORAGE_KEYS.taskDeviceId, "bbbb");
  return { clock, transport, a, b };
}

const ids = (on: Device) =>
  (on.get<TaskDevice[]>(LIST) ?? []).map((item) => item.id).sort();

const refresh = (on: Device, now: number) =>
  onDevice(on, () => ensureTaskDevice(now));

test("a device pruned from the list stays gone on every device, including one holding an old copy", async () => {
  const { clock, transport, a, b } = setup();
  await a.set(LIST, [listed("aaaa", 1), listed("bbbb", 1), listed("xxxx", 40)]);
  await a.sync("edit");
  await b.sync();
  const stale = copyOf(b, transport, clock, ALL_ON);
  assert.deepEqual(ids(b), ["aaaa", "bbbb", "xxxx"]);

  clock.now += 1_000;
  await refresh(a, NOW + 1_000);
  assert.deepEqual(ids(a), ["aaaa", "bbbb"]);
  await a.sync("edit");
  await b.sync();
  assert.deepEqual(ids(b), ["aaaa", "bbbb"]);

  await stale.sync();
  assert.deepEqual(ids(stale), ["aaaa", "bbbb"]);
  await a.sync();
  assert.deepEqual(ids(a), ["aaaa", "bbbb"]);
});

test("a device that comes back after being pruned lists itself again for everyone", async () => {
  const { clock, a, b } = setup();
  await a.set(LIST, [listed("aaaa", 1), listed("bbbb", 50)]);
  await a.sync("edit");
  await b.sync();

  clock.now += 1_000;
  await refresh(a, NOW + 1_000);
  await a.sync("edit");
  assert.deepEqual(ids(a), ["aaaa"]);

  clock.now += 1_000;
  await b.sync();
  assert.deepEqual(ids(b), ["aaaa"]);
  await refresh(b, NOW + 2_000);
  await b.sync("edit");
  await a.sync();
  assert.deepEqual(ids(a), ["aaaa", "bbbb"]);
  assert.equal(
    b.get<TaskDevice[]>(LIST).find((item) => item.id === "bbbb")?.seenAt,
    NOW + 2_000,
  );
});

test("a device that was away itself does not prune from its old view of the others", async () => {
  const { clock, a, b } = setup();
  await a.set(LIST, [listed("aaaa", 12), listed("bbbb", 40)]);
  await a.sync("edit");
  await b.sync();

  clock.now += 1_000;
  await refresh(b, NOW + 1_000);
  await b.sync("edit");

  clock.now += 1_000;
  await refresh(a, NOW + 2_000);
  assert.deepEqual(ids(a), ["aaaa", "bbbb"]);
  await a.sync("edit");
  assert.deepEqual(ids(a), ["aaaa", "bbbb"]);
  assert.equal(
    a.get<TaskDevice[]>(LIST).find((item) => item.id === "bbbb")?.seenAt,
    NOW + 1_000,
  );
});
