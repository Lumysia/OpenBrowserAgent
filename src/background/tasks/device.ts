import { getBrowserApi } from "../../shared/browser-api";
import { storage } from "../../shared/storage";

const SEEN_REFRESH_MS = 24 * 60 * 60_000;

const OS_NAMES: Record<string, string> = {
  mac: "macOS",
  win: "Windows",
  linux: "Linux",
  cros: "ChromeOS",
  android: "Android",
  openbsd: "OpenBSD",
  fuchsia: "Fuchsia",
};

async function defaultName(id: string) {
  const platform = await Promise.resolve()
    .then(() => getBrowserApi().runtime.getPlatformInfo())
    .catch(() => undefined);
  const os = (platform && OS_NAMES[platform.os]) || platform?.os;
  return [os, id.slice(0, 4).toUpperCase()].filter(Boolean).join(" · ");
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
  const devices = await storage.taskDevices.get();
  const listed = devices.find((device) => device.id === deviceId);
  if (!listed) {
    const name = await defaultName(deviceId);
    await storage.taskDevices.update((items) => [
      ...items.filter((device) => device.id !== deviceId),
      { id: deviceId, name, seenAt: now },
    ]);
  } else if (now - listed.seenAt > SEEN_REFRESH_MS)
    await storage.taskDevices.update((items) =>
      items.map((device) =>
        device.id === deviceId ? { ...device, seenAt: now } : device,
      ),
    );
  return deviceId;
}
