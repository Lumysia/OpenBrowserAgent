import { storage } from "../storage";
import type { Preferences } from "../types";
import type { RunContext } from "./lifecycle";

export function runContextFrom({
  deviceId,
  preferences,
}: {
  deviceId: string | undefined;
  preferences: Pick<Preferences, "tasksPaused"> | undefined;
}): RunContext {
  return {
    deviceId: deviceId || "",
    allPaused: preferences?.tasksPaused === true,
  };
}

export async function loadRunContext() {
  const [deviceId, preferences] = await Promise.all([
    storage.taskDeviceId.get(),
    storage.preferences.get(),
  ]);
  return runContextFrom({ deviceId, preferences });
}
