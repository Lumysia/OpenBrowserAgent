import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { PROVIDER_SIGN_INS } from "../src/shared/provider-sign-in";
import { providerKeyLocked } from "../src/shared/sync-keys-lock";
import {
  refreshChatGPT,
  revokeChatGPT,
  signInWithChatGPT,
} from "../src/shared/sign-in/chatgpt";
import {
  providerRequestKey,
  signOutProvider,
} from "../src/shared/sign-in/flows";
import { signInWithOpenRouter } from "../src/shared/sign-in/openrouter";
import { SignInCancelled } from "../src/shared/sign-in/redirect";
import {
  SignInError,
  forgetProviderCredential,
  oauthHostId,
  providerCredential,
  retriesUnauthorized,
  saveProviderCredential,
  signedInKey,
} from "../src/shared/sign-in/tokens";
import type { TokenCredential } from "../src/shared/sign-in/credentials";
import { storage } from "../src/shared/storage";
import { STORAGE_KEYS } from "../src/shared/storage-keys";
import { USER_ERROR_CODE, UserError } from "../src/shared/user-errors";
import {
  eventListeners,
  fakeTabs,
  installChrome,
  type MemoryArea,
} from "./fake-chrome";

const CHATGPT = PROVIDER_SIGN_INS.chatgpt;
const OPENROUTER = PROVIDER_SIGN_INS.openrouter;
const NOW = 1_800_000_000_000;
const DIRECT = "chatgpt.tokens.use.direct";

type Call = { url: string; form: URLSearchParams; json: unknown };
type Reply = { status?: number; body: unknown };

let local: MemoryArea;
let calls: Call[];
let replies: Reply[];
let browser: ReturnType<typeof fakeBrowser>;
const realFetch = globalThis.fetch;
const realNow = Date.now;

function fakeBrowser() {
  const tabs = fakeTabs();
  const onRemoved = eventListeners<(tabId: number) => void>();
  const onBeforeNavigate =
    eventListeners<
      (details: { tabId: number; frameId: number; url: string }) => void
    >();
  const api = {
    tabs: {
      ...tabs.api,
      onRemoved,
      remove: async (id: number) => {
        await tabs.api.remove(id);
        onRemoved.emit(id);
      },
    },
    webNavigation: { onBeforeNavigate },
  };
  return {
    api,
    tabs,
    onBeforeNavigate,
    onRemoved,
    opened: () => [...tabs.state.tabs.values()],
    navigate: (url: string, frameId = 0) => {
      const [tab] = [...tabs.state.tabs.values()];
      onBeforeNavigate.emit({ tabId: tab.id!, frameId, url });
    },
  };
}

function token(extra: Record<string, unknown> = {}) {
  return {
    access_token: "access-2",
    refresh_token: "refresh-2",
    expires_in: 3600,
    scope: `openid ${DIRECT}`,
    ...extra,
  };
}

function credential(overrides: Partial<TokenCredential> = {}): TokenCredential {
  return {
    signIn: "chatgpt",
    access: "access-1",
    refresh: "refresh-1",
    expires: NOW + 60 * 60 * 1000,
    clientId: "client-1",
    account: "me@example.test",
    ...overrides,
  };
}

function jwt(claims: Record<string, unknown>) {
  const part = (value: unknown) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${part({ alg: "none" })}.${part(claims)}.`;
}

beforeEach(() => {
  const installed = installChrome();
  local = installed.local;
  browser = fakeBrowser();
  Object.assign(installed.chrome, browser.api);
  calls = [];
  replies = [];
  Date.now = () => NOW;
  globalThis.fetch = async (input, init) => {
    const body = typeof init?.body === "string" ? init.body : "";
    const isForm = init?.body instanceof URLSearchParams;
    calls.push({
      url: String(input),
      form: new URLSearchParams(isForm ? String(init.body) : ""),
      json: body.startsWith("{") ? JSON.parse(body) : undefined,
    });
    const next = replies.shift() ?? { status: 500, body: {} };
    return Response.json(next.body, { status: next.status ?? 200 });
  };
});

afterEach(() => {
  globalThis.fetch = realFetch;
  Date.now = realNow;
});

async function pageOpened() {
  const deadline = performance.now() + 10_000;
  while (!browser.onBeforeNavigate.listeners.size) {
    assert.ok(performance.now() < deadline, "no sign-in page was opened");
    await new Promise((resolve) => setTimeout(resolve, 1));
  }
  return new URL(browser.opened()[0].url!);
}

test("Sign in with ChatGPT opens OpenAI's page with the open-source client's request and keeps a token from the redirect", async () => {
  const flow = signInWithChatGPT("host-1");
  const page = await pageOpened();
  assert.equal(`${page.origin}${page.pathname}`, CHATGPT.authorizeUrl);
  const asked = page.searchParams;
  assert.equal(asked.get("client_id"), "dynamic_agent_client");
  assert.equal(asked.get("agent_name_hint"), "OpenBrowserAgent");
  assert.equal(asked.get("ext_agent_host_id"), "urn:uuid:host-1");
  assert.equal(asked.get("response_type"), "code");
  assert.equal(asked.get("redirect_uri"), CHATGPT.redirectUri);
  assert.equal(asked.get("resource"), "https://api.openai.com/v1");
  assert.equal(asked.get("code_challenge_method"), "S256");
  assert.deepEqual(asked.get("scope")?.split(" "), [
    "openid",
    "profile",
    "email",
    "offline_access",
    "resource.invoke",
    "chatgpt.tokens.use.direct",
  ]);
  replies.push({
    body: token({ id_token: jwt({ email: "me@example.test" }) }),
  });
  browser.navigate(
    `${CHATGPT.redirectUri}?code=code-1&state=${asked.get("state")}&client_id=dyn-42`,
  );
  const signedIn = await flow;
  assert.deepEqual(signedIn, {
    signIn: "chatgpt",
    access: "access-2",
    refresh: "refresh-2",
    expires: NOW + 3600 * 1000,
    clientId: "dyn-42",
    account: "me@example.test",
  });
  const [exchange] = calls;
  assert.equal(exchange.url, CHATGPT.tokenUrl);
  assert.equal(exchange.form.get("grant_type"), "authorization_code");
  assert.equal(exchange.form.get("client_id"), "dyn-42");
  assert.equal(exchange.form.get("code"), "code-1");
  assert.equal(exchange.form.get("redirect_uri"), CHATGPT.redirectUri);
  assert.equal(exchange.form.get("resource"), "https://api.openai.com/v1");
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(exchange.form.get("code_verifier")!),
  );
  assert.equal(
    Buffer.from(digest).toString("base64url"),
    asked.get("code_challenge"),
  );
  assert.equal(browser.opened().length, 0);
});

test("a redirect with another state, or without a code, is refused before any token request", async () => {
  for (const query of [
    (state: string) => `code=c&state=other-${state}&client_id=x`,
    (state: string) => `state=${state}&error=access_denied`,
    (state: string) => `code=c&state=${state}`,
  ]) {
    const flow = signInWithChatGPT("host-1");
    const rejected = assert.rejects(flow, SignInError);
    const page = await pageOpened();
    browser.navigate(
      `${CHATGPT.redirectUri}?${query(page.searchParams.get("state")!)}`,
    );
    await rejected;
    assert.equal(calls.length, 0);
    for (const tab of browser.opened()) await browser.api.tabs.remove(tab.id!);
  }
});

test("only the top frame's redirect to the exact address counts; closing the page or aborting cancels", async () => {
  const flow = signInWithChatGPT("host-1");
  const page = await pageOpened();
  const state = page.searchParams.get("state");
  let settled = false;
  flow.then(
    () => (settled = true),
    () => (settled = true),
  );
  browser.navigate(
    `${CHATGPT.redirectUri}?code=c&state=${state}&client_id=x`,
    1,
  );
  browser.navigate(
    `http://127.0.0.1:1455/elsewhere?code=c&state=${state}&client_id=x`,
  );
  browser.navigate(
    `http://localhost:1455/auth/callback?code=c&state=${state}&client_id=x`,
  );
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.equal(settled, false);
  const closed = assert.rejects(flow, SignInCancelled);
  await browser.api.tabs.remove(browser.opened()[0].id!);
  await closed;

  const controller = new AbortController();
  const second = signInWithChatGPT("host-1", controller.signal);
  const cancelled = assert.rejects(second, SignInCancelled);
  await pageOpened();
  controller.abort();
  await cancelled;
  assert.equal(browser.opened().length, 0);
});

test("a token without the direct-use scope, or without a refresh token, is not a sign-in", async () => {
  for (const bad of [
    token({ scope: "openid profile" }),
    token({ refresh_token: undefined }),
    token({ expires_in: "soon" }),
  ]) {
    replies.push({ body: bad });
    await assert.rejects(refreshChatGPT(credential()), SignInError);
  }
});

test("refreshing sends the stored client and refresh token, and keeps the new pair and the account", async () => {
  replies.push({ body: token() });
  const next = await refreshChatGPT(credential());
  const [call] = calls;
  assert.equal(call.url, CHATGPT.tokenUrl);
  assert.deepEqual(Object.fromEntries(call.form), {
    grant_type: "refresh_token",
    client_id: "client-1",
    refresh_token: "refresh-1",
    resource: "https://api.openai.com/v1",
  });
  assert.deepEqual(next, {
    ...credential(),
    access: "access-2",
    refresh: "refresh-2",
    expires: NOW + 3600 * 1000,
  });
});

test("a stored token is used until three minutes before it expires, then refreshed once for everyone waiting", async () => {
  await saveProviderCredential("openai", credential());
  const refresh = async () => {
    throw new Error("refreshed too early");
  };
  assert.equal(await signedInKey("openai", refresh), "access-1");

  await saveProviderCredential(
    "openai",
    credential({ expires: NOW + 2 * 60 * 1000 }),
  );
  let refreshes = 0;
  const rotate = async (current: TokenCredential) => {
    refreshes += 1;
    await new Promise((resolve) => setTimeout(resolve, 5));
    return {
      ...current,
      access: `fresh-${refreshes}`,
      expires: NOW + 3_600_000,
    };
  };
  const keys = await Promise.all([
    signedInKey("openai", rotate),
    signedInKey("openai", rotate),
    signedInKey("openai", rotate),
  ]);
  assert.deepEqual(keys, ["fresh-1", "fresh-1", "fresh-1"]);
  assert.equal(refreshes, 1);
  assert.equal((await providerCredential("openai"))?.access, "fresh-1");
});

test("a refused refresh keeps the record, asks to sign in again and stops asking the provider; a network failure changes nothing", async () => {
  await saveProviderCredential("openai", credential({ expires: NOW - 1 }));
  await assert.rejects(
    signedInKey("openai", async () => {
      throw new TypeError("offline");
    }),
    TypeError,
  );
  await assert.rejects(
    signedInKey("openai", async () => {
      throw new SignInError(503, undefined, "busy");
    }),
    SignInError,
  );
  assert.ok(await providerCredential("openai"));
  assert.deepEqual(await storage.rejectedSignIns.get(), {});

  for (const status of [400, 401]) {
    await saveProviderCredential("openai", credential({ expires: NOW - 1 }));
    await assert.rejects(
      signedInKey("openai", async () => {
        throw new SignInError(status, "invalid_grant", "expired");
      }),
      (error: unknown) =>
        error instanceof UserError &&
        error.code === USER_ERROR_CODE.signInRequired,
    );
    assert.equal((await providerCredential("openai"))?.refresh, "refresh-1");
    assert.deepEqual(await storage.rejectedSignIns.get(), {
      openai: "refresh-1",
    });
  }
  let asked = 0;
  await assert.rejects(
    signedInKey("openai", async () => {
      asked += 1;
      return credential();
    }),
    (error: unknown) =>
      error instanceof UserError &&
      error.code === USER_ERROR_CODE.signInRequired,
  );
  assert.equal(asked, 0);

  await saveProviderCredential("openai", credential({ refresh: "refresh-9" }));
  assert.deepEqual(await storage.rejectedSignIns.get(), {});
  assert.equal(
    await signedInKey("openai", async () => credential()),
    "access-1",
  );
});

test("a request takes the signed-in token for a signed-in provider and the key otherwise", async () => {
  await saveProviderCredential("openai", credential());
  assert.equal(
    await providerRequestKey("openai", { signIn: "chatgpt", apiKey: "" }),
    "access-1",
  );
  assert.equal(
    await providerRequestKey("other", { apiKey: "sk-typed" }),
    "sk-typed",
  );
  assert.equal(await providerRequestKey("other", {}), "");
  await assert.rejects(
    providerRequestKey("elsewhere", { signIn: "chatgpt", apiKey: "" }),
    UserError,
  );
});

test("signing out revokes the refresh token at OpenAI and forgets it here even if revoking fails", async () => {
  await saveProviderCredential("openai", credential());
  await saveProviderCredential("keep", credential({ refresh: "refresh-keep" }));
  replies.push({ body: {} });
  await signOutProvider("openai");
  const [call] = calls;
  assert.equal(call.url, CHATGPT.revokeUrl);
  assert.deepEqual(Object.fromEntries(call.form), {
    client_id: "client-1",
    token: "refresh-1",
    token_type_hint: "refresh_token",
  });
  assert.equal(await providerCredential("openai"), undefined);
  assert.equal((await providerCredential("keep"))?.refresh, "refresh-keep");

  globalThis.fetch = async () => {
    throw new TypeError("offline");
  };
  await revokeChatGPT(credential());
  await signOutProvider("keep");
  assert.equal(await providerCredential("keep"), undefined);
  await forgetProviderCredential("keep");
});

test("OpenRouter sign-in sends the code and verifier and returns the key as an ordinary API key", async () => {
  const flow = signInWithOpenRouter();
  const page = await pageOpened();
  assert.equal(`${page.origin}${page.pathname}`, OPENROUTER.authorizeUrl);
  assert.equal(page.searchParams.get("callback_url"), OPENROUTER.redirectUri);
  assert.equal(page.searchParams.get("code_challenge_method"), "S256");
  replies.push({ body: { key: "sk-or-v1-abc", user_id: "u" } });
  browser.navigate(`${OPENROUTER.redirectUri}?code=or-code`);
  assert.equal(await flow, "sk-or-v1-abc");
  const [call] = calls;
  assert.equal(call.url, OPENROUTER.tokenUrl);
  const sent = call.json as Record<string, string>;
  assert.equal(sent.code, "or-code");
  assert.equal(sent.code_challenge_method, "S256");
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(sent.code_verifier),
  );
  assert.equal(
    Buffer.from(digest).toString("base64url"),
    page.searchParams.get("code_challenge"),
  );
  assert.equal(
    (await storage.providerCredentials.get())["openrouter"],
    undefined,
  );
});

test("OpenRouter refusing the code, or answering without a key, is an error", async () => {
  for (const reply of [
    { status: 403, body: { error: { message: "bad code" } } },
    { body: {} },
  ]) {
    const flow = signInWithOpenRouter();
    const rejected = assert.rejects(flow, SignInError);
    await pageOpened();
    replies.push(reply);
    browser.navigate(`${OPENROUTER.redirectUri}?code=x`);
    await rejected;
  }
});

test("a provider that only signs in is locked while its sign-in is missing and keys are locked", () => {
  const provider = { type: "openai", apiKey: "", signIn: "chatgpt" } as const;
  assert.equal(providerKeyLocked({ type: "openai", apiKey: "" }, true), true);
  assert.equal(providerKeyLocked(provider, true), true);
  assert.equal(providerKeyLocked(provider, true, true), false);
  assert.equal(providerKeyLocked(provider, false), false);
});

test("the install's agent id is made once and kept on this device", async () => {
  const first = await oauthHostId();
  assert.match(first, /^[0-9a-f-]{36}$/);
  assert.equal(await oauthHostId(), first);
  assert.equal(local.data[STORAGE_KEYS.oauthHostId], first);
});

test("synced sign-in records of an unknown shape are dropped when read", async () => {
  const good = credential();
  local.data[STORAGE_KEYS.providerCredentials] = {
    openai: good,
    junk: { signIn: "chatgpt", access: 4 },
    other: "text",
    future: { ...good, signIn: "somethingnew" },
  };
  assert.deepEqual(await storage.providerCredentials.get(), { openai: good });
  await storage.providerCredentials.update((credentials) => ({
    ...credentials,
    openai: { ...credentials.openai, access: "access-2" },
  }));
  const kept = local.data[STORAGE_KEYS.providerCredentials] as object;
  assert.deepEqual(Object.keys(kept), ["openai", "junk", "other", "future"]);
});

test("an access token the provider refused is refreshed once without touching the stored sign-in", async () => {
  const stored = credential();
  await saveProviderCredential("openai", stored);
  assert.equal(
    await retriesUnauthorized("openai", "access-other", false),
    true,
  );
  assert.equal(await retriesUnauthorized("none", "access-1", false), false);
  assert.equal(await retriesUnauthorized("openai", "access-1", false), true);
  assert.deepEqual(await providerCredential("openai"), stored);
  let refreshes = 0;
  const refresh = async (current: TokenCredential) => {
    refreshes += 1;
    return { ...current, access: "access-fresh", refresh: "refresh-fresh" };
  };
  assert.equal(await signedInKey("openai", refresh), "access-fresh");
  assert.equal(await signedInKey("openai", refresh), "access-fresh");
  assert.equal(refreshes, 1);
  assert.equal(
    await retriesUnauthorized("openai", "access-fresh", true),
    false,
  );
  assert.deepEqual(await storage.rejectedSignIns.get(), {
    openai: "refresh-fresh",
  });
});
