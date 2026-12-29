import assert from "node:assert/strict";
import test from "node:test";
import { normalizeProviderConfig } from "../src/shared/provider-instances";
import { STORAGE_KEYS } from "../src/shared/storage-keys";
import type { ProviderConfig } from "../src/shared/types";
import { ALL_ON, device, memoryServer, memoryTransport } from "./sync-fixtures";

const PROVIDERS = STORAGE_KEYS.provider;
type Providers = Record<string, ProviderConfig>;

function pair() {
  const clock = { now: 1_000_000_000 };
  const server = memoryServer();
  const a = device("deviceA", memoryTransport(server), clock, ALL_ON);
  const b = device("deviceB", memoryTransport(server), clock, ALL_ON);
  return { clock, a, b };
}

const openai: ProviderConfig = {
  id: "openai",
  type: "openai",
  apiKey: "sk-1",
  baseUrl: "https://api.openai.com/v1",
  models: [{ id: "openai:gpt", name: "gpt" }],
};

test("the permission 0.4.2 stored survives edits and sync, so a device still on 0.4.2 keeps it", async () => {
  const { clock, a, b } = pair();
  const consent = { host: "api.openai.com", grantedAt: 7 };
  await a.set(PROVIDERS, { openai: { ...openai, consent } });
  await a.sync("edit");
  await b.sync();

  clock.now += 60_000;
  const synced = b.get<Providers>(PROVIDERS).openai;
  await b.set(PROVIDERS, {
    openai: normalizeProviderConfig("openai", { ...synced, apiKey: "sk-2" }),
  });
  await b.sync("edit");
  await a.sync();
  for (const on of [a, b]) {
    const provider = on.get<Providers>(PROVIDERS).openai;
    assert.equal(provider.apiKey, "sk-2", on.name);
    assert.deepEqual(Reflect.get(provider, "consent"), consent, on.name);
  }
});
