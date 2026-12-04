import { STORAGE_KEYS } from "../storage-keys";
import { parseBody } from "./blobs";
import { clocksKey, type Clocks } from "./clocks";
import type { Collection } from "./collection";
import { readKey, type SyncEnv } from "./env";
import type { Payloads } from "./local";

const basesKey = (collection: string) =>
  `${STORAGE_KEYS.syncBases}:${collection}`;
const bodyKey = (collection: string, blob: string) =>
  `${basesKey(collection)}:${blob}`;

async function keptBlobs(env: SyncEnv, collection: string) {
  const index = await readKey<unknown>(env.local, basesKey(collection));
  return Array.isArray(index) ? (index as string[]) : [];
}

function neededBlobs(clocks: Clocks) {
  const needed = new Set<string>();
  for (const entry of Object.values(clocks)) {
    if (!entry.local) continue;
    if (entry.base?.blob) needed.add(entry.base.blob);
    if (entry.sent?.blob) needed.add(entry.sent.blob);
  }
  return needed;
}

type ClockWrite = {
  changed?: boolean;
  items?: Record<string, unknown>;
  bodies?: Payloads;
};

export async function saveClocks(
  env: SyncEnv,
  collection: Collection,
  clocks: Clocks,
  { changed = true, items = {}, bodies }: ClockWrite = {},
) {
  const write: Record<string, unknown> = {
    ...items,
    ...(changed ? { [clocksKey(collection.name)]: clocks } : {}),
  };
  let stale: string[] = [];
  if (collection.mergeBodies) {
    const needed = neededBlobs(clocks);
    const kept = await keptBlobs(env, collection.name);
    const next = kept.filter((blob) => needed.has(blob));
    stale = kept.filter((blob) => !needed.has(blob));
    for (const blob of needed) {
      const payload = bodies?.get(blob);
      if (next.includes(blob) || !payload) continue;
      write[bodyKey(collection.name, blob)] = parseBody(collection, payload);
      next.push(blob);
    }
    stale = stale.map((blob) => bodyKey(collection.name, blob));
    if (!next.length && kept.length) stale.push(basesKey(collection.name));
    else if (next.length !== kept.length || stale.length)
      write[basesKey(collection.name)] = next;
  }
  if (Object.keys(write).length) await env.local.set(write);
  if (stale.length) await env.local.remove(stale);
}

export async function keptBase(
  env: SyncEnv,
  collection: Collection,
  blob: string,
) {
  if (!(await keptBlobs(env, collection.name)).includes(blob)) return;
  const key = bodyKey(collection.name, blob);
  const body = (await env.local.get(key))[key];
  return body === undefined ? undefined : { body };
}

export async function clockKeys(env: SyncEnv, collection: string) {
  return [
    clocksKey(collection),
    basesKey(collection),
    ...(await keptBlobs(env, collection)).map((blob) =>
      bodyKey(collection, blob),
    ),
  ];
}
