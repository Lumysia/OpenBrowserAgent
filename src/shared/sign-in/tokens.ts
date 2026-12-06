import { withLock } from "../locks";
import type { SignInId } from "../provider-sign-in";
import { storage } from "../storage";
import { SYNC_GROUPS } from "../storage-keys";
import { NO_SYNC_BACKEND_ID } from "../sync-backends";
import { syncNow } from "../sync/client";
import { USER_ERROR_CODE, UserError } from "../user-errors";
import { recordOf } from "../values";

export type TokenCredential = {
  signIn: SignInId;
  access: string;
  refresh: string;
  expires: number;
  clientId: string;
  account?: string;
};

export type ProviderCredentials = Record<string, TokenCredential>;

const REFRESH_MARGIN_MS = 3 * 60 * 1000;

const REJECTED_GRANT_STATUSES = [400, 401];

const OTHER_DEVICE_WAITS_MS = [0, 2_000, 5_000];

const SYNC_TIMEOUT_MS = 8_000;

const MAX_ROTATIONS = 3;

export class SignInError extends Error {
  constructor(
    readonly status: number,
    readonly code: string | undefined,
    message: string,
  ) {
    super(message);
    this.name = "SignInError";
  }
}

export function signInError(status: number, data?: unknown) {
  const body = recordOf(data);
  const nested = recordOf(body.error);
  const code =
    typeof body.error === "string"
      ? body.error
      : typeof nested.code === "string"
        ? nested.code
        : undefined;
  const detail = [body.error_description, nested.message, body.message].find(
    (value): value is string => typeof value === "string" && !!value,
  );
  return new SignInError(
    status,
    code,
    detail || code || (status ? `HTTP ${status}` : "Sign-in failed"),
  );
}

export async function oauthHostId() {
  const stored = await storage.oauthHostId.get();
  if (stored) return stored;
  const id = crypto.randomUUID();
  await storage.oauthHostId.set(id);
  return id;
}

export type SignInPorts = {
  sync(): Promise<boolean>;
  wait(ms: number): Promise<void>;
};

async function credentialsSynced() {
  const [backendId, groups] = await Promise.all([
    storage.activeSyncBackendId.get(),
    storage.syncGroups.get(),
  ]);
  return backendId !== NO_SYNC_BACKEND_ID && groups[SYNC_GROUPS.keys];
}

export const SIGN_IN_PORTS: SignInPorts = {
  async sync() {
    if (!(await credentialsSynced())) return false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        syncNow().catch(() => undefined),
        new Promise((resolve) => {
          timer = setTimeout(resolve, SYNC_TIMEOUT_MS);
        }),
      ]);
    } finally {
      clearTimeout(timer);
    }
    return true;
  },
  wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
};

const signInRequired = (message?: string) =>
  new UserError(
    USER_ERROR_CODE.signInRequired,
    message || "Sign in to this provider again.",
  );

export async function providerCredential(providerId: string) {
  return (await storage.providerCredentials.get())[providerId];
}

export function credentialRejected(
  providerId: string,
  credential: Pick<TokenCredential, "refresh"> | undefined,
  rejected: Record<string, string>,
) {
  return !!credential && rejected[providerId] === credential.refresh;
}

export async function saveProviderCredential(
  providerId: string,
  credential: TokenCredential,
) {
  await storage.providerCredentials.update((credentials) => ({
    ...credentials,
    [providerId]: credential,
  }));
  await forgetRejection(providerId);
}

export async function forgetProviderCredential(providerId: string) {
  await storage.providerCredentials.update((credentials) =>
    Object.fromEntries(
      Object.entries(credentials).filter(([id]) => id !== providerId),
    ),
  );
  await forgetRejection(providerId);
}

const forgetRejection = (providerId: string) =>
  storage.rejectedSignIns.update((rejected) =>
    Object.fromEntries(
      Object.entries(rejected).filter(([id]) => id !== providerId),
    ),
  );

const rejectCredential = (
  providerId: string,
  credential: Pick<TokenCredential, "refresh">,
) =>
  storage.rejectedSignIns.update((rejected) => ({
    ...rejected,
    [providerId]: credential.refresh,
  }));

export async function rejectStoredCredential(providerId: string) {
  const credential = await providerCredential(providerId);
  if (credential) await rejectCredential(providerId, credential);
}

async function usableCredential(providerId: string) {
  const [credential, rejected] = await Promise.all([
    providerCredential(providerId),
    storage.rejectedSignIns.get(),
  ]);
  if (!credential || credentialRejected(providerId, credential, rejected))
    throw signInRequired();
  return credential;
}

async function storeRefreshed(
  providerId: string,
  from: TokenCredential,
  next: TokenCredential,
) {
  const stored = await storage.providerCredentials.update((credentials) =>
    credentials[providerId]?.refresh === from.refresh
      ? { ...credentials, [providerId]: next }
      : credentials,
  );
  if (!stored[providerId]) throw signInRequired();
}

async function newerCredential(
  providerId: string,
  credential: TokenCredential,
  ports: SignInPorts,
) {
  for (const delay of OTHER_DEVICE_WAITS_MS) {
    await ports.wait(delay);
    if (!(await ports.sync())) return undefined;
    const latest = await providerCredential(providerId);
    if (!latest) throw signInRequired();
    if (latest.refresh !== credential.refresh) return latest;
  }
  return undefined;
}

type Refresh = (credential: TokenCredential) => Promise<TokenCredential>;

const isFresh = (credential: TokenCredential) =>
  credential.expires - REFRESH_MARGIN_MS > Date.now();

export const withSignInLock = <T>(providerId: string, run: () => Promise<T>) =>
  withLock(`sign-in:${providerId}`, run);

export async function signedInKey(
  providerId: string,
  refresh: Refresh,
  ports: SignInPorts = SIGN_IN_PORTS,
) {
  return withSignInLock(providerId, async () => {
    let credential = await usableCredential(providerId);
    if (isFresh(credential)) return credential.access;
    if (await ports.sync()) credential = await usableCredential(providerId);
    for (let rotation = 0; ; rotation++) {
      if (isFresh(credential)) return credential.access;
      try {
        const next = await refresh(credential);
        await storeRefreshed(providerId, credential, next);
        await ports.sync();
        return next.access;
      } catch (error) {
        if (
          !(error instanceof SignInError) ||
          !REJECTED_GRANT_STATUSES.includes(error.status)
        )
          throw error;
        const newer =
          rotation < MAX_ROTATIONS
            ? await newerCredential(providerId, credential, ports)
            : undefined;
        if (!newer) {
          await rejectCredential(providerId, credential);
          throw signInRequired(error.message);
        }
        credential = newer;
      }
    }
  });
}
