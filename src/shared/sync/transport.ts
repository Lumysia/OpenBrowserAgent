import { parseRetryAfter } from "../retry-after";
import type { SyncCapabilities } from "../sync-backends";
import { SyncFormatError, type Root } from "./root";

type RootRead =
  | { status: "unchanged" }
  | { status: "missing" }
  | { status: "ok"; root: Root; etag?: string }
  | {
      status: "damaged";
      reason: "unreadable" | "older-format";
      etag?: string;
      previous?: Root;
    };

type RootWriteOptions = {
  previous?: Root;
  replace?: boolean;
};

type RootWrite =
  { status: "ok"; etag?: string } | { status: "conflict" } | { status: "busy" };

export type StoredBlob = { hash: string; modifiedAt: number };

export type ServerCheck = {
  strongEtags: boolean;
  honoursPreconditions: boolean;
};

export type Transport = {
  capabilities: SyncCapabilities;
  readRoot(etag?: string): Promise<RootRead>;
  writeRoot(
    root: Root,
    etag: string | undefined,
    options?: RootWriteOptions,
  ): Promise<RootWrite>;
  getBlob(hash: string): Promise<Uint8Array | undefined>;
  hasBlob(hash: string): Promise<boolean>;
  putBlob(hash: string, payload: Uint8Array): Promise<void>;
  deleteBlob(hash: string): Promise<void>;
  listBlobs(): Promise<StoredBlob[]>;
  clear(): Promise<void>;
  check(): Promise<ServerCheck>;
};

export class SyncHttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly retryAfterMs?: number,
  ) {
    super(message);
  }
}

export class BlobIntegrityError extends Error {}

export function damagedRoot(
  error: unknown,
  etag: string | undefined,
  previous?: Root,
): RootRead {
  if (!(error instanceof SyncFormatError) || error.newerFormat) throw error;
  return {
    status: "damaged",
    reason: error.olderFormat ? "older-format" : "unreadable",
    etag,
    previous,
  };
}

const RETRY_AFTER_MIN_MS = 1_000;
const RETRY_AFTER_MAX_MS = 60 * 60_000;

export function syncRetryAfter(value: string | null, now = Date.now()) {
  return parseRetryAfter(
    value,
    { min: RETRY_AFTER_MIN_MS, max: RETRY_AFTER_MAX_MS },
    now,
  );
}

export const isRateLimit = (error: unknown): error is SyncHttpError =>
  error instanceof SyncHttpError &&
  (error.status === 429 || error.status === 503);
