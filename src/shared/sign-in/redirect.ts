import { getBrowserApi } from "../browser-api";

export class SignInCancelled extends Error {
  constructor() {
    super("Sign-in was cancelled");
    this.name = "SignInCancelled";
  }
}

function isRedirect(url: string | undefined, redirectUri: string) {
  if (!url) return false;
  try {
    const target = new URL(url);
    const expected = new URL(redirectUri);
    return (
      target.origin === expected.origin && target.pathname === expected.pathname
    );
  } catch {
    return false;
  }
}

export async function captureRedirect(
  authorizeUrl: string,
  redirectUri: string,
  signal?: AbortSignal,
): Promise<URL> {
  const api = getBrowserApi();
  const tab = await api.tabs.create({ url: authorizeUrl, active: true });
  const tabId = tab.id;
  if (tabId === undefined) throw new SignInCancelled();
  if (signal?.aborted) {
    await api.tabs.remove(tabId).catch(() => undefined);
    throw new SignInCancelled();
  }
  return new Promise<URL>((resolve, reject) => {
    const finish = (result: URL | Error) => {
      api.tabs.onUpdated.removeListener(onUpdated);
      api.tabs.onRemoved.removeListener(onRemoved);
      api.webNavigation.onBeforeNavigate.removeListener(onNavigate);
      signal?.removeEventListener("abort", onAbort);
      if (result instanceof URL) {
        void api.tabs.remove(tabId).catch(() => undefined);
        resolve(result);
      } else reject(result);
    };
    const check = (url: string | undefined) => {
      if (url && isRedirect(url, redirectUri)) finish(new URL(url));
    };
    const onUpdated = (id: number, change: { url?: string }) => {
      if (id === tabId) check(change.url);
    };
    const onNavigate = (details: {
      tabId: number;
      frameId: number;
      url: string;
    }) => {
      if (details.tabId === tabId && details.frameId === 0) check(details.url);
    };
    const onRemoved = (id: number) => {
      if (id === tabId) finish(new SignInCancelled());
    };
    const onAbort = () => {
      void api.tabs.remove(tabId).catch(() => undefined);
      finish(new SignInCancelled());
    };
    api.tabs.onUpdated.addListener(onUpdated);
    api.tabs.onRemoved.addListener(onRemoved);
    api.webNavigation.onBeforeNavigate.addListener(onNavigate);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}
