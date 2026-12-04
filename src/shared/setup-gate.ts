import { configuredModels } from "./model-choice";
import { storage } from "./storage";
import type { ProviderState } from "./types";

export function isSetupFinished(
  setupDone: boolean | undefined,
  providers: ProviderState | undefined,
) {
  return !!setupDone || configuredModels(providers).length > 0;
}

export async function readSetupFinished() {
  const [setupDone, providers] = await Promise.all([
    storage.setupDone.get(),
    storage.provider.get(),
  ]);
  return isSetupFinished(setupDone, providers);
}

export function watchSetupFinished(callback: (finished: boolean) => void) {
  const changed = () => {
    readSetupFinished().then(callback).catch(console.warn);
  };
  const stops = [
    storage.setupDone.watch(changed),
    storage.provider.watch(changed),
  ];
  return () => stops.forEach((stop) => stop());
}
