import { getBrowserApi } from "../shared/browser-api";
import {
  pageHost,
  patternsCover,
  type SiteMatchPatterns,
} from "../shared/site-hosts";
import { storage } from "../shared/storage";
import type { Preferences } from "../shared/types";

type RegisteredScript = chrome.scripting.RegisteredContentScript;

export type ContentScript = {
  id: string;
  file: string;
  allFrames: boolean;
  matchOriginAsFallback?: boolean;
  runAt?: "document_start" | "document_idle";
  world?: "MAIN";
};

export async function syncContentScript(
  script: ContentScript,
  patterns: SiteMatchPatterns | undefined,
) {
  const scripting = getBrowserApi().scripting;
  if (!scripting?.registerContentScripts) return;
  const [existing] = await scripting.getRegisteredContentScripts({
    ids: [script.id],
  });
  if (!patterns) {
    if (existing)
      await scripting.unregisterContentScripts({ ids: [script.id] });
    return;
  }
  const registered: RegisteredScript = {
    id: script.id,
    js: [script.file],
    matches: patterns.matches,
    excludeMatches: patterns.excludeMatches,
    allFrames: script.allFrames,
    runAt: script.runAt ?? "document_idle",
    ...(script.world && { world: script.world }),
    persistAcrossSessions: true,
  };
  if (existing && samePatterns(existing, registered)) return;
  if (existing)
    await scripting.updateContentScripts([
      { ...registered, matchOriginAsFallback: existing.matchOriginAsFallback },
    ]);
  else await register(registered, script.matchOriginAsFallback === true);
  const tabs = await getBrowserApi().tabs.query({});
  await Promise.all(
    tabs.map((tab) => {
      const host = pageHost(tab.url);
      const covered =
        tab.id !== undefined &&
        !!host &&
        patternsCover(patterns, host) &&
        !(existing && patternsCover(existing, host));
      return covered ? injectContentScript(tab.id!, script) : undefined;
    }),
  );
}

export function registerWhile(
  script: ContentScript,
  patterns: (preferences: Preferences) => SiteMatchPatterns | undefined,
) {
  let queue = Promise.resolve();
  const sync = (preferences: Preferences) => {
    queue = queue
      .then(() => syncContentScript(script, patterns(preferences)))
      .catch((error) =>
        console.warn(`Registering the ${script.id} script failed`, error),
      );
  };
  void storage.preferences.get().then(sync);
  storage.preferences.watch(sync);
}

export function injectContentScript(tabId: number, script: ContentScript) {
  return getBrowserApi()
    .scripting.executeScript({
      target: script.allFrames ? { tabId, allFrames: true } : { tabId },
      files: [script.file],
      ...(script.world && { world: script.world }),
    })
    .then(
      () => true,
      () => false,
    );
}

async function register(script: RegisteredScript, originFallback: boolean) {
  const scripting = getBrowserApi().scripting;
  if (originFallback)
    try {
      await scripting.registerContentScripts([
        { ...script, matchOriginAsFallback: true },
      ]);
      return;
    } catch {}
  await scripting.registerContentScripts([script]);
}

function samePatterns(a: RegisteredScript, b: RegisteredScript) {
  const key = (script: RegisteredScript) =>
    JSON.stringify([
      [...(script.matches || [])].sort(),
      [...(script.excludeMatches || [])].sort(),
      script.js,
      !!script.allFrames,
      script.runAt ?? "document_idle",
      script.world ?? "ISOLATED",
    ]);
  return key(a) === key(b);
}
