import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { requestText } from "../src/background/pi-provider";
import { bytesText, gunzip } from "../src/shared/sync/codec";
import { SYNC_COLLECTIONS } from "../src/shared/sync/collections";
import { saveProviderCredential } from "../src/shared/sign-in/tokens";
import type { TokenCredential } from "../src/shared/sign-in/credentials";
import { STORAGE_KEYS } from "../src/shared/storage-keys";
import { installChrome } from "./fake-chrome";
import { providerFixture, reply } from "./provider-fixtures";
import {
  device,
  memoryServer,
  memoryTransport,
  type MemoryServer,
} from "./sync-fixtures";

const realFetch = globalThis.fetch;

const credential = (
  overrides: Partial<TokenCredential> = {},
): TokenCredential => ({
  signIn: "chatgpt",
  access: "access-1",
  refresh: "refresh-1",
  expires: Date.now() + 60 * 60 * 1000,
  clientId: "client-1",
  account: "me@example.test",
  ...overrides,
});

beforeEach(() => {
  installChrome();
});

afterEach(() => {
  globalThis.fetch = realFetch;
});

test("a signed-in ChatGPT request carries the token and none of the fields that sign-in rejects", async () => {
  await saveProviderCredential("openai", credential());
  const fixture = await providerFixture((received, response) =>
    reply(response, received.protocol, { text: "OK" }),
  );
  globalThis.fetch = (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input));
    return url.host === "api.openai.com"
      ? realFetch(`${fixture.baseUrl}${url.pathname}`, init)
      : realFetch(input, init);
  };
  try {
    const { text } = await requestText(
      {
        provider: "openai-responses",
        catalog: "openai",
        providerId: "openai",
        signIn: "chatgpt",
        apiKey: "",
        baseUrl: "https://api.openai.com/v1",
        modelName: "gpt-5.1",
      },
      { prompt: "Hi" },
      { reasoning: "high" },
    );
    assert.equal(text, "OK");
    const [sent] = fixture.requests;
    assert.equal(sent.url, "/v1/responses");
    assert.equal(sent.headers.authorization, "Bearer access-1");
    assert.equal(sent.body.max_output_tokens, undefined);
    assert.equal(sent.body.store, false);
    assert.deepEqual(
      sent.body.input.filter(
        (item: { type?: string }) => item.type === "configuration_update",
      ),
      [],
    );
  } finally {
    await fixture.close();
  }
});

async function serverText(server: MemoryServer) {
  const parts = [server.root, ...server.blobs.values()].filter(
    (bytes): bytes is Uint8Array => !!bytes,
  );
  return (
    await Promise.all(
      parts.map(async (bytes) =>
        bytesText(await gunzip(bytes).catch(() => bytes)),
      ),
    )
  ).join("\n");
}

test("the install's agent id stays on this device while the sign-in itself syncs", async () => {
  const keys = SYNC_COLLECTIONS.flatMap((collection) => collection.keys);
  assert.ok(keys.includes(STORAGE_KEYS.providerCredentials));
  assert.ok(!keys.includes(STORAGE_KEYS.oauthHostId));
  assert.ok(!keys.includes(STORAGE_KEYS.rejectedSignIns));

  const clock = { now: 1_000_000_000 };
  const server = memoryServer();
  const settings = { syncKeys: true, syncChats: true, syncFiles: true };
  const a = device("deviceA", memoryTransport(server), clock, settings);
  const b = device("deviceB", memoryTransport(server), clock, settings);
  await a.set(STORAGE_KEYS.oauthHostId, "secret-host-id");
  await a.set(STORAGE_KEYS.rejectedSignIns, { openai: "secret-refresh" });
  await a.set(STORAGE_KEYS.providerCredentials, {
    openai: credential({ access: "secret-access", refresh: "secret-refresh" }),
  });
  await a.sync("edit");
  clock.now += 60_000;
  await b.sync();

  assert.equal(b.get(STORAGE_KEYS.oauthHostId), undefined);
  assert.equal(b.get(STORAGE_KEYS.rejectedSignIns), undefined);
  assert.equal(
    b.get<Record<string, TokenCredential>>(STORAGE_KEYS.providerCredentials)
      .openai.refresh,
    "secret-refresh",
  );
  const stored = await serverText(server);
  assert.match(stored, /provider-credentials/);
  for (const secret of ["secret-access", "secret-refresh", "secret-host-id"])
    assert.doesNotMatch(stored, new RegExp(secret));
});
