import { errorMessage } from "../error-message";
import {
  canonicalJson,
  gunzip,
  gzip,
  sha256Hex,
  bytesText,
  jsonBytes,
} from "./codec";
import type { StorageArea } from "./env";
import { bytesToBase64, base64ToBytes } from "../binary";
import { GARBAGE_GRACE_MS } from "./blobs";
import { syncBackendCapabilities } from "../sync-backends";
import {
  emptyRoot,
  validateRoot,
  type Keyring,
  type Root,
  type SyncRecord,
} from "./root";
import {
  BlobIntegrityError,
  damagedRoot,
  SyncHttpError,
  type Transport,
} from "./transport";

export const BROWSER_SYNC_LIMITS = {
  totalBytes: 102_400,
  itemBytes: 8_192,
  items: 512,
  partChars: 7_800,
} as const;

const RECORD = "r:";
const PART = "p:";
const META = "m";

type Meta = { format: string; keyring?: Keyring };

const metaOf = (root: Root): Meta => ({
  format: root.format,
  ...(root.keyring ? { keyring: root.keyring } : {}),
});

const versionOf = (records: Record<string, SyncRecord>, meta: unknown) =>
  sha256Hex(new TextEncoder().encode(canonicalJson({ records, meta })));

type Items = Record<string, unknown>;
type RecordRef = { clock: string; ref: string };
type PartsHeader = { parts: number };

const UNREFERENCED_PARTS_MS = GARBAGE_GRACE_MS;

export type PartsSeen = {
  load(): Promise<Record<string, number>>;
  save(seen: Record<string, number>): Promise<void>;
};

function memoryPartsSeen(): PartsSeen {
  let seen: Record<string, number> = {};
  return {
    load: async () => ({ ...seen }),
    save: async (next) => void (seen = { ...next }),
  };
}

export class SyncQuotaError extends Error {}

export class SyncNotReadyError extends Error {}

const itemSize = (key: string, value: unknown) =>
  new TextEncoder().encode(key).length +
  new TextEncoder().encode(JSON.stringify(value)).length;

async function partsOf(hash: string, payload: Uint8Array): Promise<Items> {
  const encoded = bytesToBase64(await gzip(payload));
  const items: Items = {};
  let count = 0;
  for (
    let offset = 0;
    offset < encoded.length || count === 0;
    offset += BROWSER_SYNC_LIMITS.partChars
  )
    items[`${PART}${hash}:${count++}`] = encoded.slice(
      offset,
      offset + BROWSER_SYNC_LIMITS.partChars,
    );
  items[`${PART}${hash}`] = { parts: count } satisfies PartsHeader;
  return items;
}

async function readParts(items: Items, hash: string) {
  const count = (items[`${PART}${hash}`] as Partial<PartsHeader> | undefined)
    ?.parts;
  if (typeof count !== "number") return undefined;
  let encoded = "";
  for (let index = 0; index < count; index++) {
    const part = items[`${PART}${hash}:${index}`];
    if (typeof part !== "string") return undefined;
    encoded += part;
  }
  const payload = await gunzip(base64ToBytes(encoded)).catch(() => undefined);
  if (!payload || (await sha256Hex(payload)) !== hash)
    throw new BlobIntegrityError(`Sync content ${hash} is damaged.`);
  return payload;
}

export function createBrowserSyncTransport(
  area: StorageArea,
  now: () => number = Date.now,
  partsSeen: PartsSeen = memoryPartsSeen(),
): Transport {
  async function recordItems(records: Record<string, SyncRecord>) {
    const items: Items = {};
    for (const [id, record] of Object.entries(records)) {
      const key = `${RECORD}${id}`;
      if (itemSize(key, record) <= BROWSER_SYNC_LIMITS.itemBytes) {
        items[key] = record;
        continue;
      }
      const payload = jsonBytes(record);
      const hash = await sha256Hex(payload);
      items[key] = { clock: record.clock, ref: hash } satisfies RecordRef;
      Object.assign(items, await partsOf(hash, payload));
    }
    return items;
  }

  async function readAll() {
    return (await area.get(null)) as Items;
  }

  return {
    capabilities: syncBackendCapabilities("browser-sync"),
    async readRoot(etag) {
      const items = await readAll();
      const records: Record<string, SyncRecord> = {};
      for (const [key, value] of Object.entries(items)) {
        if (!key.startsWith(RECORD)) continue;
        const ref = value as Partial<RecordRef>;
        if (typeof ref?.ref !== "string") {
          records[key.slice(RECORD.length)] = value as SyncRecord;
          continue;
        }
        const payload = await readParts(items, ref.ref);
        if (!payload)
          throw new SyncNotReadyError("Synced items still arriving.");
        records[key.slice(RECORD.length)] = JSON.parse(bytesText(payload));
      }
      const meta = items[META] as Partial<Meta> | undefined;
      const version = await versionOf(records, meta);
      if (etag === version) return { status: "unchanged" };
      if (!meta && !Object.keys(records).length) return { status: "missing" };
      try {
        const root = validateRoot({
          ...emptyRoot(),
          ...(meta?.keyring ? { keyring: meta.keyring } : {}),
          format: meta ? meta.format : "openbrowseragent.sync.v0",
          records,
        });
        return { status: "ok", root, etag: version };
      } catch (error) {
        return damagedRoot(error, version);
      }
    },
    async writeRoot(root) {
      const current = await readAll();
      const next = await recordItems(root.records);
      next[META] = metaOf(root);
      for (const key of Object.keys(next))
        if (key.startsWith(PART) && !key.slice(PART.length).includes(":"))
          next[key] = current[key] ?? next[key];
      const referenced = partHashes(next);
      for (const record of Object.values(root.records))
        if (record.blob) referenced.add(record.blob);
      const replaced = partHashes(current);
      const seen = await partsSeen.load();
      const stillSeen: Record<string, number> = {};
      const keep = (key: string) => {
        if (key in next || key.startsWith(RECORD)) return key in next;
        if (!key.startsWith(PART)) return false;
        const hash = key.slice(PART.length).split(":")[0];
        if (referenced.has(hash)) return true;
        if (replaced.has(hash)) return false;
        stillSeen[hash] = seen[hash] ?? now();
        return now() - stillSeen[hash] < UNREFERENCED_PARTS_MS;
      };
      const proposed: Items = {};
      for (const [key, value] of Object.entries(current))
        if (keep(key)) proposed[key] = value;
      Object.assign(proposed, next);
      checkQuota(proposed);
      const changed = Object.fromEntries(
        Object.entries(next).filter(
          ([key, value]) =>
            canonicalJson(current[key]) !== canonicalJson(value),
        ),
      );
      const stale = Object.keys(current).filter((key) => !keep(key));
      await guard(async () => {
        if (Object.keys(changed).length) await area.set(changed);
        if (stale.length) await area.remove(stale);
      });
      await partsSeen.save(
        Object.fromEntries(
          Object.entries(stillSeen).filter(
            ([, at]) => now() - at < UNREFERENCED_PARTS_MS,
          ),
        ),
      );
      return { status: "ok", etag: await versionOf(root.records, next[META]) };
    },
    async getBlob(hash) {
      return readParts(await readAll(), hash);
    },
    async hasBlob(hash) {
      return `${PART}${hash}` in (await area.get(`${PART}${hash}`));
    },
    async putBlob(hash, payload) {
      const parts = await partsOf(hash, payload);
      const current = await readAll();
      checkQuota({ ...current, ...parts });
      await guard(() => area.set(parts));
      const seen = await partsSeen.load();
      seen[hash] ??= now();
      await partsSeen.save(seen);
    },
    async deleteBlob(hash) {
      const keys = Object.keys(await readAll()).filter(
        (key) => key === `${PART}${hash}` || key.startsWith(`${PART}${hash}:`),
      );
      if (keys.length) await area.remove(keys);
    },
    listBlobs: async () => [],
    async clear() {
      const keys = Object.keys(await readAll());
      if (keys.length) await area.remove(keys);
    },
    check: async () => ({ strongEtags: true, honoursPreconditions: true }),
  };
}

function partHashes(items: Items) {
  const hashes = new Set<string>();
  for (const [key, value] of Object.entries(items)) {
    if (!key.startsWith(RECORD) || !value || typeof value !== "object")
      continue;
    const record = value as Partial<SyncRecord & RecordRef>;
    if (typeof record.blob === "string") hashes.add(record.blob);
    if (typeof record.ref === "string") hashes.add(record.ref);
  }
  return hashes;
}

function checkQuota(items: Items) {
  let total = 0;
  for (const [key, value] of Object.entries(items)) {
    const size = itemSize(key, value);
    if (size > BROWSER_SYNC_LIMITS.itemBytes)
      throw new SyncQuotaError(`Sync item ${key} is ${size} bytes.`);
    total += size;
  }
  if (total > BROWSER_SYNC_LIMITS.totalBytes)
    throw new SyncQuotaError(
      `Browser sync storage would hold ${total} bytes; its limit is ${BROWSER_SYNC_LIMITS.totalBytes}.`,
    );
  if (Object.keys(items).length > BROWSER_SYNC_LIMITS.items)
    throw new SyncQuotaError(
      `Browser sync storage would hold ${Object.keys(items).length} items; its limit is ${BROWSER_SYNC_LIMITS.items}.`,
    );
}

const WRITE_QUOTA_PAUSE_MS = 60_000;

async function guard(write: () => Promise<void>) {
  try {
    await write();
  } catch (error) {
    const message = errorMessage(error);
    if (/MAX_WRITE_OPERATIONS/i.test(message))
      throw new SyncHttpError(message, 429, WRITE_QUOTA_PAUSE_MS);
    if (/QUOTA_BYTES/i.test(message)) throw new SyncQuotaError(message);
    throw error;
  }
}
