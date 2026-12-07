import type { ScheduledTask, TaskDevice } from "./types";

const DAY_MS = 24 * 60 * 60_000;

export const DEVICE_AGE = {
  refreshMs: DAY_MS / 4,
  recentMs: 3 * DAY_MS,
  keepMs: 30 * DAY_MS,
} as const;

export type DevicePlace =
  | { kind: "here" }
  | { kind: "online"; name: string }
  | { kind: "offline"; name: string; days: number };

const usedBy = (tasks: ScheduledTask[]) =>
  new Set(tasks.map((task) => task.deviceId));

const seenWithin = (device: TaskDevice, now: number, ms: number) =>
  now - device.seenAt < ms;

export function pickableDevices(
  devices: TaskDevice[],
  tasks: ScheduledTask[],
  thisDeviceId: string,
  now: number,
) {
  const used = usedBy(tasks);
  return devices
    .filter(
      (device) =>
        device.id === thisDeviceId ||
        used.has(device.id) ||
        seenWithin(device, now, DEVICE_AGE.recentMs),
    )
    .sort(
      (left, right) =>
        Number(right.id === thisDeviceId) - Number(left.id === thisDeviceId) ||
        right.seenAt - left.seenAt,
    );
}

export function keptDevices(
  devices: TaskDevice[],
  tasks: ScheduledTask[],
  thisDeviceId: string,
  now: number,
) {
  const used = usedBy(tasks);
  return devices.filter(
    (device) =>
      device.id === thisDeviceId ||
      used.has(device.id) ||
      seenWithin(device, now, DEVICE_AGE.keepMs),
  );
}

export function devicePlace(
  deviceId: string,
  devices: TaskDevice[],
  thisDeviceId: string,
  now: number,
): DevicePlace {
  if (deviceId && deviceId === thisDeviceId) return { kind: "here" };
  const device = devices.find((item) => item.id === deviceId);
  const name = device?.name || deviceId.slice(0, 8);
  if (!device || seenWithin(device, now, DEVICE_AGE.recentMs))
    return { kind: "online", name };
  return {
    kind: "offline",
    name,
    days: Math.floor((now - device.seenAt) / DAY_MS),
  };
}
