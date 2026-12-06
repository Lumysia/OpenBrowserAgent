import assert from "node:assert/strict";
import { AsyncLocalStorage } from "node:async_hooks";
import { afterEach, beforeEach, test } from "node:test";
import { isDeepStrictEqual } from "node:util";
import { PROVIDER_SIGN_INS } from "../src/shared/provider-sign-in";
import { refreshChatGPT } from "../src/shared/sign-in/chatgpt";
import { SIGN_IN_PORTS } from "../src/shared/sign-in/ports";
import { registerSyncHandler } from "../src/shared/sync/client";
import { DEFAULT_SYNC_STATUS } from "../src/shared/sync/state";
import { signOutProvider } from "../src/shared/sign-in/flows";
import {
  credentialRejected,
  forgetProviderCredential,
  providerCredential,
  saveProviderCredential,
  SignInRequiredError,
  signedInKey,
} from "../src/shared/sign-in/tokens";
import type { TokenCredential } from "../src/shared/sign-in/credentials";
import type { SignInPorts } from "../src/shared/sign-in/ports";
import { storage } from "../src/shared/storage";
import { STORAGE_KEYS } from "../src/shared/storage-keys";
import { SYNC_COLLECTIONS } from "../src/shared/sync/collections";
import { decodeRoot } from "../src/shared/sync/root";
import { USER_ERROR_CODE, UserError } from "../src/shared/user-errors";
import { eventListeners } from "./fake-chrome";
import {
  device,
  memoryServer,
  memoryTransport,
  type Device,
  type MemoryServer,
} from "./sync-fixtures";

const CHATGPT = PROVIDER_SIGN_INS.chatgpt;
const START = 1_800_000_000_000;
const HOUR = 3_600_000;
const RECORD = "provider-credentials/openai";
const SECRETS = ["secret-access-0", "secret-refresh-0"];

const realFetch = globalThis.fetch;
const realNow = Date.now;
const realNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
const realChrome = globalThis.chrome;
const current = new AsyncLocalStorage<Device>();
const clock = { now: START };

function install() {
  const queues = new Map<string, Promise<unknown>>();
  const area = () => current.getStore()!.env.local;
  Object.assign(globalThis, {
    chrome: {
      storage: {
        local: {
          get: (keys: never) => area().get(keys),
          set: (items: never) => area().set(items),
          remove: (keys: never) => area().remove(keys),
        },
        onChanged: eventListeners(),
      },
    },
  });
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: {
      locks: {
        request(name: string, run: () => Promise<unknown>) {
          const key = `${current.getStore()?.name}:${name}`;
          const next = (queues.get(key) ?? Promise.resolve())
            .catch(() => undefined)
            .then(run);
          queues.set(key, next);
          return next;
        },
      },
    },
  });
  Date.now = () => clock.now;
}

const credential = (
  overrides: Partial<TokenCredential> = {},
): TokenCredential => ({
  signIn: "chatgpt",
  access: SECRETS[0],
  refresh: SECRETS[1],
  expires: clock.now + HOUR,
  clientId: "client-1",
  account: "me@example.test",
  ...overrides,
});

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => (resolve = done));
  return { promise, resolve };
}

function tokenServer(initial = SECRETS[1]) {
  const both = deferred();
  const state = {
    presentedTwice: both.promise,
    current: initial,
    issued: 0,
    dead: false,
    presented: [] as string[],
    revoked: [] as string[],
  };
  const answer = (status: number, body: unknown) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { "content-type": "application/json" },
    });
  globalThis.fetch = async (input, init) => {
    const url = String(input instanceof Request ? input.url : input);
    const form = new URLSearchParams(String(init?.body));
    await new Promise((resolve) => setTimeout(resolve, 2));
    if (url === CHATGPT.revokeUrl) {
      state.revoked.push(form.get("token")!);
      state.dead = true;
      return answer(200, {});
    }
    assert.equal(url, CHATGPT.tokenUrl);
    const presented = form.get("refresh_token")!;
    state.presented.push(presented);
    if (state.presented.length === 2) both.resolve();
    if (state.dead || presented !== state.current)
      return answer(400, { error: "invalid_grant" });
    state.issued += 1;
    state.current = `refresh-${state.issued}`;
    return answer(200, {
      access_token: `access-${state.issued}`,
      refresh_token: state.current,
      expires_in: 3600,
      scope: "openid chatgpt.tokens.use.direct",
    });
  };
  return state;
}

function pair(settings: Parameters<typeof device>[3] = { syncKeys: true }) {
  const server = memoryServer();
  const a = device("deviceA", memoryTransport(server), clock, settings);
  const b = device("deviceB", memoryTransport(server), clock, settings);
  for (const each of [a, b]) {
    each.seed(STORAGE_KEYS.activeSyncBackendId, "webdav-test");
    each.seed(STORAGE_KEYS.provider, {
      openai: { id: "openai", type: "openai-responses", signIn: "chatgpt" },
    });
  }
  return { server, a, b };
}

function portsOf(
  on: Device,
  hooks: { beforeSync?: () => Promise<void>; wait?: () => Promise<void> } = {},
): SignInPorts {
  return {
    async sync() {
      await hooks.beforeSync?.();
      clock.now += 1_000;
      await on.sync("manual");
      return true;
    },
    async wait() {
      clock.now += 2_000;
      await hooks.wait?.();
    },
  };
}

const onDevice = <T>(on: Device, run: () => Promise<T>) =>
  current.run(on, async () => {
    const result = await run();
    await on.settle();
    return result;
  });

const key = (on: Device, ports = portsOf(on)) =>
  onDevice(on, () => signedInKey("openai", refreshChatGPT, ports));

const stored = (on: Device) => onDevice(on, () => providerCredential("openai"));

async function signInOnA(a: Device, b: Device, overrides = {}) {
  const signedIn = credential(overrides);
  await onDevice(a, () => saveProviderCredential("openai", signedIn));
  await a.sync("edit");
  clock.now += 1_000;
  await b.sync();
  return signedIn;
}

async function serverText(server: MemoryServer) {
  const root = await decodeRoot(server.root!);
  return JSON.stringify(root);
}

beforeEach(() => {
  clock.now = START;
  install();
});

afterEach(() => {
  globalThis.fetch = realFetch;
  Date.now = realNow;
  Object.assign(globalThis, { chrome: realChrome });
  if (realNavigator)
    Object.defineProperty(globalThis, "navigator", realNavigator);
});

test("a sign-in made on one device reaches the other, encrypted with the keys, and works there without a refresh", async () => {
  const { server, a, b } = pair();
  const remote = tokenServer();
  const signedIn = await signInOnA(a, b);
  assert.deepEqual(await stored(b), signedIn);
  assert.equal(await key(b), SECRETS[0]);
  assert.deepEqual(remote.presented, []);
  const text = await serverText(server);
  assert.match(text, /provider-credentials\/openai/);
  for (const secret of SECRETS) assert.doesNotMatch(text, new RegExp(secret));
});

test("with keys not synced a sign-in stays on its device", async () => {
  const { server, a, b } = pair({ syncKeys: false });
  await signInOnA(a, b);
  assert.equal(await stored(b), undefined);
  assert.doesNotMatch(await serverText(server), /provider-credentials/);
});

test("a refresh on one device is written back, so the other device uses it instead of refreshing the old token", async () => {
  const { a, b } = pair();
  const remote = tokenServer();
  await signInOnA(a, b, { expires: clock.now + 60_000 });
  clock.now += 30_000;

  assert.equal(await key(a), "access-1");
  assert.equal((await stored(a))?.refresh, "refresh-1");
  assert.equal(await key(b), "access-1");
  assert.deepEqual(remote.presented, [SECRETS[1]]);
  assert.deepEqual(await stored(b), await stored(a));
});

test("two devices refreshing at the same moment both stay signed in on the one new token", async () => {
  const { a, b } = pair();
  const remote = tokenServer();
  await signInOnA(a, b, { expires: clock.now + 60_000 });
  clock.now += 30_000;

  const pushed = deferred();
  const gated = (on: Device): SignInPorts => {
    let calls = 0;
    const plain = portsOf(on);
    return {
      async sync() {
        calls += 1;
        if (calls > 1) await remote.presentedTwice;
        const done = await plain.sync();
        const record = on.get<Record<string, TokenCredential>>(
          STORAGE_KEYS.providerCredentials,
        );
        if (calls > 1 && record.openai.refresh === "refresh-1")
          pushed.resolve();
        return done;
      },
      wait: () => pushed.promise,
    };
  };
  const [first, second] = await Promise.all([
    key(a, gated(a)),
    key(b, gated(b)),
  ]);
  assert.equal(first, "access-1");
  assert.equal(second, "access-1");
  assert.deepEqual(remote.presented, [SECRETS[1], SECRETS[1]]);
  assert.equal(remote.issued, 1);
  await a.sync();
  await b.sync();
  assert.deepEqual(await stored(a), await stored(b));
  assert.equal((await stored(b))?.refresh, "refresh-1");
  assert.deepEqual(await onDevice(b, () => storage.rejectedSignIns.get()), {});
  assert.deepEqual(await onDevice(a, () => storage.rejectedSignIns.get()), {});
});

test("a refresh that loses to another device whose answer has not arrived marks the old token and takes the new one when it does", async () => {
  const { a, b } = pair();
  const remote = tokenServer();
  await signInOnA(a, b, { expires: clock.now + 60_000 });
  clock.now += 30_000;
  assert.equal(await key(a, portsOf(a)), "access-1");

  const late = portsOf(b);
  await assert.rejects(
    onDevice(b, () =>
      signedInKey("openai", refreshChatGPT, {
        sync: async () => false,
        wait: late.wait,
      }),
    ),
    (error: unknown) =>
      error instanceof UserError &&
      error.code === USER_ERROR_CODE.signInRequired,
  );
  assert.deepEqual(remote.presented, [SECRETS[1], SECRETS[1]]);
  assert.equal((await stored(b))?.refresh, SECRETS[1]);
  const marked = await onDevice(b, () => storage.rejectedSignIns.get());
  assert.ok(credentialRejected("openai", await stored(b), marked));

  await b.sync();
  assert.equal((await stored(b))?.refresh, "refresh-1");
  assert.equal(await key(b), "access-1");
});

test("a grant the provider no longer accepts keeps the record, fails fast, and a new sign-in on any device replaces it everywhere", async () => {
  const { a, b } = pair();
  const remote = tokenServer();
  await signInOnA(a, b, { expires: clock.now - 1_000 });
  remote.dead = true;

  for (let attempt = 0; attempt < 2; attempt++)
    await assert.rejects(
      key(a),
      (error: unknown) =>
        error instanceof UserError &&
        error.code === USER_ERROR_CODE.signInRequired,
    );
  assert.equal(remote.presented.length, 1);
  assert.ok(await stored(a));
  await a.sync();
  await b.sync();
  assert.ok(await stored(b));

  remote.dead = false;
  remote.current = "refresh-new";
  await onDevice(b, () =>
    saveProviderCredential(
      "openai",
      credential({ access: "access-new", refresh: "refresh-new" }),
    ),
  );
  await b.sync("edit");
  await a.sync();
  assert.equal(await key(a), "access-new");
  assert.deepEqual(await onDevice(a, () => storage.rejectedSignIns.get()), {
    openai: SECRETS[1],
  });
});

test("signing out revokes the latest token and removes the sign-in from every device", async () => {
  const { a, b } = pair();
  const remote = tokenServer();
  await signInOnA(a, b, { expires: clock.now + 60_000 });
  clock.now += 30_000;
  assert.equal(await key(b), "access-1");

  await onDevice(a, () => signOutProvider("openai", portsOf(a)));
  assert.deepEqual(remote.revoked, ["refresh-1"]);
  assert.equal(await stored(a), undefined);
  await b.sync();
  assert.equal(await stored(b), undefined);
  await assert.rejects(
    key(b),
    (error: unknown) =>
      error instanceof UserError &&
      error.code === USER_ERROR_CODE.signInRequired,
  );
  assert.deepEqual(remote.presented, [SECRETS[1]]);
});

test("a sign-out on one device beats a refresh the other device made before it learned of it", async () => {
  const { a, b } = pair();
  tokenServer();
  await signInOnA(a, b, { expires: clock.now + 60_000 });
  clock.now += 30_000;

  assert.equal(
    await key(b, { sync: async () => false, wait: async () => {} }),
    "access-1",
  );
  await onDevice(a, () => signOutProvider("openai", portsOf(a)));
  clock.now += 1_000;
  await b.sync();
  assert.equal(await stored(b), undefined);
  await a.sync();
  assert.equal(await stored(a), undefined);
});

test("a collection marked atomic keeps one device's whole record, never fields from both", async () => {
  const { a, b } = pair();
  await signInOnA(a, b);
  clock.now += 1_000;
  await onDevice(a, () =>
    storage.providerCredentials.update((credentials) => ({
      ...credentials,
      openai: { ...credentials.openai, account: "renamed@example.test" },
    })),
  );
  clock.now += 1_000;
  await onDevice(b, () =>
    storage.providerCredentials.update((credentials) => ({
      ...credentials,
      openai: {
        ...credentials.openai,
        access: "access-b",
        refresh: "refresh-b",
      },
    })),
  );
  await a.sync("edit");
  await b.sync("edit");
  await a.sync();
  assert.deepEqual(await stored(a), await stored(b));
  const merged = await stored(a);
  assert.equal(merged?.refresh, "refresh-b");
  assert.equal(merged?.account, "me@example.test");
});

test("a device from before sign-ins synced leaves them in the sync data and its own local sign-in alone", async () => {
  const { server, a, b } = pair();
  await signInOnA(a, b);
  const removed = SYNC_COLLECTIONS.filter(
    (collection) => collection.name === "provider-credentials",
  );
  const kept = SYNC_COLLECTIONS.filter(
    (collection) => !removed.includes(collection),
  );
  b.seed(STORAGE_KEYS.providerCredentials, {
    openai: credential({ access: "local-only", refresh: "local-refresh" }),
  });
  SYNC_COLLECTIONS.splice(0, SYNC_COLLECTIONS.length, ...kept);
  try {
    clock.now += 1_000;
    await b.set(STORAGE_KEYS.preferences, { autoScroll: false });
    await b.sync("edit");
  } finally {
    SYNC_COLLECTIONS.splice(0, SYNC_COLLECTIONS.length, ...kept, ...removed);
  }
  const root = await decodeRoot(server.root!);
  assert.ok(root.records[RECORD], "the sign-in record is still on the server");
  assert.equal((await stored(b))?.access, "local-only");
  clock.now += 1_000;
  await a.sync();
  assert.equal((await stored(a))?.access, SECRETS[0]);
});

test("a refresh that finishes after the sign-in was removed or replaced does not overwrite what arrived meanwhile", async () => {
  const { a, b } = pair();
  tokenServer();
  const ports = { sync: async () => false, wait: async () => {} };
  await signInOnA(a, b, { expires: clock.now - 1_000 });
  const refreshed = credential({ access: "refreshed", refresh: "refresh-x" });

  await assert.rejects(
    onDevice(a, () =>
      signedInKey(
        "openai",
        async () => {
          await forgetProviderCredential("openai");
          return refreshed;
        },
        ports,
      ),
    ),
    (error: unknown) =>
      error instanceof UserError &&
      error.code === USER_ERROR_CODE.signInRequired,
  );
  assert.equal(await stored(a), undefined);

  await onDevice(a, () =>
    saveProviderCredential(
      "openai",
      credential({ expires: clock.now - 1_000 }),
    ),
  );
  const newer = credential({ access: "newer", refresh: "refresh-newer" });
  const used = await onDevice(a, () =>
    signedInKey(
      "openai",
      async () => {
        await saveProviderCredential("openai", newer);
        return refreshed;
      },
      ports,
    ),
  );
  assert.equal(used, "refreshed");
  assert.deepEqual(await stored(a), newer);
});

test("a device that has not been given the sync passphrase does not refresh a stale sign-in it could never share", async () => {
  const { a, b } = pair();
  const remote = tokenServer();
  await signInOnA(a, b, { expires: clock.now - 1_000 });
  b.seed(STORAGE_KEYS.syncStatus, {
    ...DEFAULT_SYNC_STATUS,
    keys: { onServer: true, unlocked: false },
  });
  await assert.rejects(
    onDevice(b, () => signedInKey("openai", refreshChatGPT)),
    (error: unknown) =>
      error instanceof UserError &&
      error.code === USER_ERROR_CODE.syncKeysLocked,
  );
  assert.deepEqual(remote.presented, []);
});

test("a refresh is pushed even when the edit listener has not recorded it yet", async () => {
  const { a, b } = pair();
  tokenServer();
  await signInOnA(a, b, { expires: clock.now + 60_000 });
  clock.now += 30_000;
  a.env.local.listeners.length = 0;
  assert.equal(await key(a), "access-1");
  clock.now += 1_000;
  await b.sync();
  assert.equal((await stored(b))?.refresh, "refresh-1");
});

test("a device that never had the sign-in says so, and one whose token was refused says that", async () => {
  const { a, b } = pair();
  const remote = tokenServer();
  await signInOnA(a, b, { expires: clock.now - 1_000 });
  remote.dead = true;
  await assert.rejects(
    key(a),
    (error: unknown) =>
      error instanceof SignInRequiredError && error.missing === false,
  );
  await onDevice(a, () => forgetProviderCredential("openai"));
  await assert.rejects(
    key(a),
    (error: unknown) =>
      error instanceof SignInRequiredError && error.missing === true,
  );
});

test("the sign-in sync port asks for a sync only while keys are shared, unlocked and the last round worked", async () => {
  const { a } = pair();
  let rounds = 0;
  registerSyncHandler(async () => {
    rounds += 1;
    return DEFAULT_SYNC_STATUS;
  });
  const asked = () => onDevice(a, () => SIGN_IN_PORTS.sync());
  assert.equal(await asked(), true);
  assert.equal(rounds, 1);
  a.seed(STORAGE_KEYS.syncStatus, {
    ...DEFAULT_SYNC_STATUS,
    keys: { onServer: true, unlocked: false },
  });
  assert.equal(await asked(), false);
  a.seed(STORAGE_KEYS.syncStatus, {
    ...DEFAULT_SYNC_STATUS,
    pausedUntil: clock.now + 60_000,
  });
  assert.equal(await asked(), false);
  a.seed(STORAGE_KEYS.syncStatus, { ...DEFAULT_SYNC_STATUS, error: "offline" });
  assert.equal(await asked(), false);
  assert.equal(await onDevice(a, () => SIGN_IN_PORTS.sync(true)), true);
  assert.equal(rounds, 2);
  a.seed(STORAGE_KEYS.syncGroups, { syncKeys: false });
  a.seed(STORAGE_KEYS.syncStatus, DEFAULT_SYNC_STATUS);
  assert.equal(await asked(), false);
  assert.equal(rounds, 2);
});

test("signing out on a device that has not pulled the sign-in yet still revokes it and removes it everywhere", async () => {
  const { a, b } = pair();
  const remote = tokenServer();
  const signedIn = credential();
  await onDevice(a, () => saveProviderCredential("openai", signedIn));
  await a.sync("edit");
  assert.equal(await stored(b), undefined);

  await onDevice(b, () => signOutProvider("openai", portsOf(b)));
  assert.deepEqual(remote.revoked, [signedIn.refresh]);
  await a.sync();
  assert.equal(await stored(a), undefined);
});

test("a refused refresh still pulls once when the last sync round failed, and takes the other device's tokens", async () => {
  const { a, b } = pair();
  const remote = tokenServer();
  await signInOnA(a, b, { expires: clock.now + 60_000 });
  clock.now += 30_000;
  assert.equal(await key(a), "access-1");
  b.seed(STORAGE_KEYS.syncStatus, { ...DEFAULT_SYNC_STATUS, error: "offline" });
  registerSyncHandler(async () => {
    await b.sync("manual");
    return DEFAULT_SYNC_STATUS;
  });
  const used = await onDevice(b, () => signedInKey("openai", refreshChatGPT));
  assert.equal(used, "access-1");
  assert.deepEqual(remote.presented, [SECRETS[1], SECRETS[1]]);
  assert.deepEqual(await onDevice(b, () => storage.rejectedSignIns.get()), {});
});

const ALPHA_5_SIGN_IN = {
  signIn: "chatgpt",
  access: "alpha5-access",
  refresh: "alpha5-refresh",
  expires: START + HOUR,
  clientId: "client-alpha5",
  account: "me@example.test",
};

test("a sign-in a device stored before sign-ins synced is uploaded by that device's next round, with no new sign-in", async () => {
  const { server, a, b } = pair();
  tokenServer();
  await a.sync("manual");
  clock.now += 1_000;
  await b.sync("manual");
  a.seed(STORAGE_KEYS.providerCredentials, { openai: ALPHA_5_SIGN_IN });
  clock.now += 1_000;
  await a.sync("poll");
  clock.now += 1_000;
  await b.sync("poll");
  assert.deepEqual(await stored(b), ALPHA_5_SIGN_IN);
  assert.deepEqual(await stored(a), ALPHA_5_SIGN_IN);
  assert.doesNotMatch(await serverText(server), /alpha5-(access|refresh)/);
});

test("a sign-in stored before sign-ins synced is uploaded on the first round after the update, and with keys not synced it stays", async () => {
  const kept = pair({ syncKeys: false });
  kept.a.seed(STORAGE_KEYS.providerCredentials, { openai: ALPHA_5_SIGN_IN });
  await kept.a.sync("startup");
  await kept.b.sync("startup");
  assert.equal(await stored(kept.b), undefined);
  assert.deepEqual(await stored(kept.a), ALPHA_5_SIGN_IN);

  const { a, b } = pair();
  a.seed(STORAGE_KEYS.providerCredentials, { openai: ALPHA_5_SIGN_IN });
  await a.sync("startup");
  clock.now += 1_000;
  await b.sync("startup");
  assert.deepEqual(await stored(b), ALPHA_5_SIGN_IN);
});

test("when both devices hold a sign-in of their own after the update, they settle on one whole sign-in", async () => {
  const { a, b } = pair();
  tokenServer();
  const other = credential({ access: "b-access", refresh: "b-refresh" });
  await onDevice(b, () => saveProviderCredential("openai", other));
  a.seed(STORAGE_KEYS.providerCredentials, { openai: ALPHA_5_SIGN_IN });
  for (const round of [a, b, a, b]) {
    clock.now += 1_000;
    await round.sync("poll");
  }
  const onA = await stored(a);
  const onB = await stored(b);
  assert.deepEqual(onA, onB);
  assert.ok(
    [ALPHA_5_SIGN_IN, other].some((whole) => isDeepStrictEqual(whole, onA)),
  );
});
