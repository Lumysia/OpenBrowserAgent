import { readBrowserName } from "../../shared/browser-name";
import { getBrowserApi } from "../../shared/browser-api";
import { storage } from "../../shared/storage";
import { DEVICE_AGE, keptDevices } from "../../shared/tasks/devices";

const OS_NAMES: Record<string, string> = {
  mac: "macOS",
  win: "Windows",
  linux: "Linux",
  cros: "ChromeOS",
  android: "Android",
  openbsd: "OpenBSD",
  fuchsia: "Fuchsia",
};

const joinName = (parts: Array<string | undefined>) =>
  parts.filter(Boolean).join(" · ");

async function deviceNames(id: string) {
  const platform = await Promise.resolve()
    .then(() => getBrowserApi().runtime.getPlatformInfo())
    .catch(() => undefined);
  const os = (platform && OS_NAMES[platform.os]) || platform?.os;
  const browser = await readBrowserName().catch(() => undefined);
  const code = id.slice(0, 4).toUpperCase();
  return {
    current: joinName([browser, os, code]),
    firstVersion: joinName([os, code]),
  };
}

export async function ensureTaskDevice(now = Date.now()) {
  let id = await storage.taskDeviceId.get();
  const [syncId, pairedSyncId] = await Promise.all([
    storage.syncDeviceId.get(),
    storage.taskDeviceSyncId.get(),
  ]);
  if (!id || (syncId && pairedSyncId && syncId !== pairedSyncId)) {
    id = crypto.randomUUID();
    await storage.taskDeviceId.set(id);
  }
  if (syncId !== pairedSyncId) await storage.taskDeviceSyncId.set(syncId);
  const deviceId = id;
  const [devices, names] = await Promise.all([
    storage.taskDevices.get(),
    deviceNames(deviceId),
  ]);
  const listed = devices.find((device) => device.id === deviceId);
  if (!listed) {
    await storage.taskDevices.update((items) => [
      ...items.filter((device) => device.id !== deviceId),
      { id: deviceId, name: names.current, seenAt: now },
    ]);
    return deviceId;
  }
  const name = listed.name === names.firstVersion ? names.current : listed.name;
  if (name === listed.name && now - listed.seenAt <= DEVICE_AGE.refreshMs)
    return deviceId;
  const viewIsFresh = now - listed.seenAt < DEVICE_AGE.recentMs;
  const tasks = viewIsFresh ? await storage.tasks.get() : [];
  await storage.taskDevices.update((items) => {
    const refreshed = items.map((device) =>
      device.id === deviceId ? { ...device, name, seenAt: now } : device,
    );
    return viewIsFresh
      ? keptDevices(refreshed, tasks, deviceId, now)
      : refreshed;
  });
  return deviceId;
}
