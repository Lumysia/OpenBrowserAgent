import { isRecord } from "../values";
import { includes, type Version } from "./clocks";
import { sameJson } from "./codec";
import { compareClocks } from "./hlc";
import { mergeChanges } from "./merge-content";
import type { SyncRecord } from "./root";

export type BlobMerge = { base?: string; mine: string; theirs: string };

export type Side = "mine" | "theirs";

export type Decision =
  | { kind: "none" }
  | { kind: "accept" }
  | { kind: "push"; record: SyncRecord }
  | { kind: "apply"; record: SyncRecord }
  | {
      kind: "merge";
      data: unknown;
      blob?: string | BlobMerge;
      size?: number;
      newer: Side;
      versions: SyncRecord[];
    };

export type DecisionInput = {
  local?: SyncRecord;
  untracked?: boolean;
  changedHere?: boolean;
  base?: Version;
  remote?: SyncRecord;
  mergesContent: boolean;
  atomic?: boolean;
  dataHash: (data: unknown) => Promise<string>;
};

const NONE: Decision = { kind: "none" };
const push = (record: SyncRecord): Decision => ({ kind: "push", record });
const apply = (record: SyncRecord): Decision => ({ kind: "apply", record });

export async function decide(input: DecisionInput): Promise<Decision> {
  const { local, remote } = input;
  if (!local) return remote ? apply(remote) : NONE;
  if (!remote) return local.deleted ? NONE : push(local);
  if (input.untracked) return conflict(input, local, remote, undefined, false);
  if (local.clock === remote.clock)
    return input.changedHere ? { kind: "accept" } : NONE;
  if (input.changedHere && includes(remote, local.clock)) return apply(remote);
  const mineNewer = compareClocks(local.clock, remote.clock) > 0;
  if (!input.changedHere) return mineNewer ? push(local) : apply(remote);
  if (includes(local, remote.clock)) return push(local);
  if (mineNewer && input.base?.clock === remote.clock) return push(local);
  return conflict(input, local, remote, input.base, mineNewer);
}

async function conflict(
  { mergesContent, atomic, dataHash }: DecisionInput,
  mine: SyncRecord,
  theirs: SyncRecord,
  base: Version | undefined,
  mineNewer: boolean,
): Promise<Decision> {
  if (mine.deleted || theirs.deleted)
    return mineNewer ? push(mine) : apply(theirs);

  const [mineData, theirsData] = await Promise.all([
    dataHash(mine.data),
    dataHash(theirs.data),
  ]);
  if (mineData === theirsData && mine.blob === theirs.blob)
    return apply(theirs);
  const mineDataChanged = mineData !== base?.dataHash;
  const theirsDataChanged = theirsData !== base?.dataHash;
  const mineWins = mineDataChanged && (!theirsDataChanged || mineNewer);
  let data = mineWins ? mine.data : theirs.data;
  if (!atomic && base && mineDataChanged && theirsDataChanged)
    data = mergeFields(base.data, mine.data, theirs.data, mineNewer) ?? data;

  const mineBlobChanged = mine.blob !== base?.blob;
  const theirsBlobChanged = theirs.blob !== base?.blob;
  let blob: string | BlobMerge | undefined;
  let size: number | undefined;
  if (!mineBlobChanged || mine.blob === theirs.blob || !theirsBlobChanged) {
    const takeMine = mineBlobChanged && !theirsBlobChanged;
    blob = takeMine ? mine.blob : theirs.blob;
    size = takeMine ? mine.size : theirs.size;
  } else if (mergesContent && mine.blob && theirs.blob)
    blob = { base: base?.blob, mine: mine.blob, theirs: theirs.blob };
  else {
    blob = mineNewer ? mine.blob : theirs.blob;
    size = mineNewer ? mine.size : theirs.size;
  }

  if (blob === theirs.blob && data === theirs.data) return apply(theirs);
  if (blob === mine.blob && data === mine.data && mineNewer) return push(mine);
  return {
    kind: "merge",
    data,
    blob,
    size,
    newer: mineNewer ? "mine" : "theirs",
    versions: [mine, theirs],
  };
}

export function mergeFields(
  base: unknown,
  mine: unknown,
  theirs: unknown,
  mineNewer: boolean,
) {
  if (!isRecord(base) || !isRecord(mine) || !isRecord(theirs)) return;
  const merged = mineNewer
    ? mergeChanges(base, mine, theirs)
    : mergeChanges(base, theirs, mine);
  if (sameJson(merged, theirs)) return theirs;
  if (sameJson(merged, mine)) return mine;
  return merged;
}
