import { getBrowserApi } from "./browser-api";
import { OPTIONS_HASH } from "./config";
import { providerUntouched } from "./provider-instances";
import { sessionRecord } from "./session-record";
import {
  FIRST_SETUP_STEP,
  type SetupProgress,
  type SetupReturn,
} from "./setup-steps";
import { storage } from "./storage";
import { STORAGE_KEYS } from "./storage-keys";
import { focusTab, openOrFocusOptions } from "./tab-navigation";

export const setupProgress = sessionRecord<SetupProgress | undefined>(
  STORAGE_KEYS.setupProgress,
  () => undefined,
);

export async function releaseSetupProvider(providerId: string) {
  const next = await storage.provider.update((providers) => {
    const provider = providers[providerId];
    if (!provider || !providerUntouched(providerId, provider)) return providers;
    const { [providerId]: _removed, ...rest } = providers;
    return rest;
  });
  return !next[providerId];
}

export function openSetup() {
  return openOrFocusOptions(OPTIONS_HASH.welcome);
}

export async function restartSetup(hash?: string) {
  const api = getBrowserApi();
  const tabId = hash ? (await api.tabs.getCurrent())?.id : undefined;
  await setupProgress.update((progress) => {
    const { returnTo: _previous, ...rest } = progress ?? {};
    return {
      ...rest,
      step: FIRST_SETUP_STEP,
      ...(hash && tabId !== undefined && { returnTo: { tabId, hash } }),
    };
  });
  await openSetup();
}

export async function leaveSetup(returnTo: SetupReturn | undefined) {
  const api = getBrowserApi();
  const own = (await api.tabs.getCurrent())?.id;
  if (own === undefined) return;
  if (returnTo?.tabId === own)
    return focusTab(own, api.runtime.getURL(`/options.html${returnTo.hash}`));
  if (returnTo) await focusTab(returnTo.tabId).catch(() => undefined);
  await api.tabs.remove(own);
}
