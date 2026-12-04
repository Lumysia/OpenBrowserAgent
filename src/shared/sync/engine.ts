import { CLOCK_LOCK, SYNC_LOCK } from "../locks";
import { SYNC_GROUPS, type SyncGroupSettings } from "../storage-keys";
import { saveClocks } from "./bases";
import {
  checkUploads,
  deleteBlobs,
  dropExpiredGarbage,
  nextRoot,
  ORPHAN_SWEEP_INTERVAL_MS,
  restoreLostBlobs,
  storedBlobs,
  sweepOrphans,
  uploadBlobs,
} from "./blobs";
import {
  confirmedEntry,
  includes,
  issuedClocks,
  loadClocks,
  observeRemote,
  sentEntry,
  type ClockEntry,
  type Clocks,
} from "./clocks";
import { canonicalJson } from "./codec";
import type { Collection } from "./collection";
import { rotateDeviceId } from "./device";
import {
  enabledCollections,
  splitRecordId,
  syncCollection,
} from "./collections";
import type { SyncEnv } from "./env";
import { compareClocks } from "./hlc";
import {
  keysOn,
  openRoot,
  removeLocalKeyring,
  roundKeys,
  sealRoot,
  type RoundKeys,
} from "./keys";
import { project, readLocal, type Payloads, type Snapshot } from "./local";
import { reconcile } from "./reconcile";
import { emptyRoot, type Root, type SyncRecord } from "./root";
import {
  loadSyncState,
  saveSyncState,
  SYNC_WARNINGS,
  type SyncState,
  type MassDelete,
  type MassDeleteAnswer,
  type SyncWarning,
} from "./state";
import type { Transport } from "./transport";

export type SyncContext = {
  env: SyncEnv;
  transport: Transport;
  scope: string;
  device: string;
  settings: SyncGroupSettings;
};

export type RoundReason =
  "edit" | "poll" | "open" | "startup" | "manual" | "remote";

type RoundResult = {
  pending: number;
  held: number;
  checked: boolean;
  wrote: boolean;
  warnings: SyncWarning[];
  massDelete?: MassDelete[];
  keys?: KeysStatus;
};

type KeysStatus = { onServer: boolean; unlocked: boolean };

const MAX_WRITE_ATTEMPTS = 4;
const WRITE_RETRY_BASE_MS = 100;
const WRITE_RETRY_JITTER_MS = 400;

export type RoundOptions = {
  massDelete?: MassDeleteAnswer | MassDeleteAnswer[];
};

export function runSyncRound(
  context: SyncContext,
  reason: RoundReason,
  options: RoundOptions = {},
): Promise<RoundResult> {
  return context.env.lock(SYNC_LOCK, () => round(context, reason, options));
}

async function round(
  given: SyncContext,
  reason: RoundReason,
  options: RoundOptions,
): Promise<RoundResult> {
  let context = given;
  const { env, transport } = context;
  let { device } = context;
  const collections = enabledCollections(
    context.settings,
    transport.capabilities,
  );
  const state = await loadSyncState(env.local, context.scope);
  const payloads: Payloads = new Map();
  const snapshot = await readLocal(env, device, collections, payloads);
  const result: RoundResult = {
    pending: countWaiting(snapshot, state.remote?.root),
    held: snapshot.held.size,
    checked: false,
    wrote: false,
    warnings: [],
  };
  if (reason === "edit" && !result.pending) return result;

  const seen = storedBlobs(state.remote?.root ?? emptyRoot());
  try {
    let conflicted = false;
    for (let attempt = 1; ; attempt++) {
      const sentEtag = state.remote?.etag;
      const read = await transport.readRoot(sentEtag);
      result.checked = true;
      let raw: Root;
      let etag: string | undefined;
      let damaged = false;
      if (read.status === "unchanged") {
        raw = state.remote!.root;
        etag = sentEtag;
        if (conflicted) {
          result.warnings.push(SYNC_WARNINGS.unreliableEtags);
          break;
        }
      } else if (read.status === "missing") {
        raw = emptyRoot();
      } else if (read.status === "damaged") {
        raw = read.previous ?? emptyRoot();
        etag = read.etag;
        damaged = true;
        if (read.reason === "unreadable")
          result.warnings.push(SYNC_WARNINGS.recoveredRoot);
      } else {
        raw = read.root;
        etag = read.etag;
        if (
          state.remote?.etag &&
          etag !== state.remote.etag &&
          canonicalJson(raw) === canonicalJson(state.remote.root)
        )
          result.warnings.push(SYNC_WARNINGS.unreliableEtags);
      }
      const keys = await roundKeys(env.local, context.scope, raw.keyring);
      const remote = await openRoot(raw, keys);
      const compared = keys.unlocked
        ? collections
        : collections.filter((collection) => !collection.encrypted);
      const issued = issuedClocks(snapshot.clocks.values());
      if (await observeRemote(env, remote, device, issued)) {
        device = await rotateDeviceId(env);
        context = { ...context, device };
        result.warnings.push(SYNC_WARNINGS.clonedDevice);
      }
      await settleSent(env, remote, snapshot, payloads);

      const outcome = await reconcile(
        context,
        compared,
        snapshot,
        remote,
        payloads,
        [options.massDelete ?? []].flat(),
      );
      result.warnings.push(...outcome.warnings);
      await updateEntries(
        env,
        outcome.accepted,
        snapshot,
        confirmedEntry,
        payloads,
      );
      result.keys = keysStatus(raw, keys, context.settings);
      if (outcome.massDelete) {
        result.massDelete = outcome.massDelete;
        state.remote = damaged ? undefined : { root: raw, etag };
        break;
      }
      const now = env.now();
      await localPayloads(env, remote, outcome.pushes, payloads);
      const merged = nextRoot(remote, device, outcome.pushes, now);
      const collected = dropExpiredGarbage(merged, now);
      const sealed = await sealRoot(merged, raw, keys);
      const next = sealed.root;
      if (!keysOn(next)) await removeLocalKeyring(env.local, context.scope);
      if (
        !outcome.pushes.size &&
        !collected.length &&
        !sealed.changed &&
        !damaged
      ) {
        state.remote = { root: raw, etag };
        break;
      }
      if (read.status !== "missing" && !etag && !damaged) {
        result.warnings.push(SYNC_WARNINGS.unreliableEtags);
        state.remote = { root: raw, etag };
        break;
      }
      const uploaded = await uploadBlobs(
        transport,
        remote,
        outcome.pushes,
        payloads,
      );
      await updateEntries(env, outcome.pushes, snapshot, sentEntry, payloads);
      const written = await transport.writeRoot(next, etag, {
        previous: damaged || read.status === "missing" ? undefined : raw,
        replace: damaged,
      });
      if (written.status === "ok") {
        state.remote = { root: next, etag: written.etag };
        result.keys = keysStatus(next, keys, context.settings);
        for (const hash of uploaded)
          if (seen.has(hash)) (state.uploads ??= {})[hash] = now;
        result.wrote = true;
        await deleteBlobs(transport, collected);
        break;
      }
      conflicted = written.status === "conflict";
      state.remote = damaged ? undefined : { root: raw, etag };
      for (const hash of storedBlobs(raw)) seen.add(hash);
      if (attempt >= MAX_WRITE_ATTEMPTS)
        throw new Error("Sync write conflict retries exhausted.");
      await new Promise((resolve) =>
        setTimeout(
          resolve,
          WRITE_RETRY_BASE_MS + Math.random() * WRITE_RETRY_JITTER_MS * attempt,
        ),
      );
    }
    if (state.remote?.etag && !result.massDelete) {
      await checkUploads(env, transport, collections, state);
      if (
        transport.capabilities.listsBlobs &&
        env.now() - (state.lastSweepAt ??= env.now()) >=
          ORPHAN_SWEEP_INTERVAL_MS
      ) {
        const stored = await transport.listBlobs();
        await sweepOrphans(transport, state.remote.root, stored, env.now());
        await restoreLostBlobs(
          env,
          transport,
          collections,
          state.remote.root,
          stored,
        );
        state.lastSweepAt = env.now();
      }
    }
  } finally {
    await saveSyncState(env.local, state);
  }
  result.pending = countWaiting(snapshot, state.remote?.root);
  result.warnings = [...new Set(result.warnings)];
  return result;
}

function keysStatus(
  root: Root,
  keys: RoundKeys,
  settings: SyncGroupSettings,
): KeysStatus | undefined {
  if (!settings[SYNC_GROUPS.keys] && !root.keyring) return undefined;
  return { onServer: !!root.keyring, unlocked: keys.unlocked };
}

export function countWaiting(
  snapshot: Pick<Snapshot, "copies" | "clocks"> & { held?: Set<string> },
  root: Root | undefined,
) {
  let count = 0;
  for (const recordId of new Set([
    ...snapshot.copies.keys(),
    ...snapshot.clocks.keys(),
  ])) {
    if (snapshot.held?.has(recordId)) continue;
    const entry = snapshot.clocks.get(recordId);
    const remote = root?.records[recordId];
    if (!entry) {
      if (snapshot.copies.get(recordId) && !remote) count++;
      continue;
    }
    const newer = !remote || compareClocks(entry.clock, remote.clock) > 0;
    if (entry.deleted ? newer && !!remote && !remote.deleted : newer) count++;
  }
  return count;
}

async function settleSent(
  env: SyncEnv,
  remote: Root,
  snapshot: Snapshot,
  bodies: Payloads,
) {
  const held = new Map<string, SyncRecord>();
  for (const [recordId, entry] of snapshot.clocks) {
    const now = remote.records[recordId];
    if (entry.sent && now && includes(now, entry.sent.clock))
      held.set(recordId, entry.sent as SyncRecord);
  }
  await updateEntries(env, held, snapshot, confirmedEntry, bodies);
}

async function updateEntries(
  env: SyncEnv,
  records: Map<string, SyncRecord>,
  snapshot: Snapshot,
  change: (
    id: string,
    entry: ClockEntry,
    record: SyncRecord,
  ) => Promise<ClockEntry>,
  bodies: Payloads,
) {
  const byCollection = new Map<string, Array<[string, SyncRecord]>>();
  for (const [recordId, record] of records) {
    const { collection, id } = splitRecordId(recordId);
    byCollection.set(collection, [
      ...(byCollection.get(collection) ?? []),
      [id, record],
    ]);
  }
  for (const [collection, list] of byCollection)
    await env.lock(CLOCK_LOCK, async () => {
      const clocks: Clocks = await loadClocks(env.local, collection);
      for (const [id, record] of list) {
        if (clocks[id]) clocks[id] = await change(id, clocks[id], record);
        const recordId = `${collection}/${id}`;
        const read = snapshot.clocks.get(recordId);
        if (read) snapshot.clocks.set(recordId, await change(id, read, record));
      }
      await saveClocks(env, syncCollection(collection)!, clocks, { bodies });
    });
}

async function localPayloads(
  env: SyncEnv,
  remote: Root,
  pushes: Map<string, SyncRecord>,
  payloads: Payloads,
) {
  const present = storedBlobs(remote);
  const missing = [...pushes].filter(
    ([, record]) =>
      record.blob && !present.has(record.blob) && !payloads.has(record.blob),
  );
  const byCollection = new Map<string, Set<string>>();
  for (const [recordId] of missing) {
    const { collection, id } = splitRecordId(recordId);
    byCollection.set(
      collection,
      (byCollection.get(collection) ?? new Set()).add(id),
    );
  }
  for (const [name, ids] of byCollection) {
    const collection = syncCollection(name)!;
    const entries = await collection.read(env, (id) => ids.has(id));
    for (const id of ids) {
      const entry = entries.get(id);
      if (entry?.body !== undefined)
        await project(collection, entry, undefined, payloads);
    }
  }
  for (const [recordId, record] of missing) {
    const payload = payloads.get(record.blob!);
    if (!payload) pushes.delete(recordId);
    else if (record.size === undefined) record.size = payload.length;
  }
}
