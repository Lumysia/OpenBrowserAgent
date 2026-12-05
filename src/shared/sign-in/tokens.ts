import { withLock } from "../locks";
import type { SignInId } from "../provider-sign-in";
import { storage } from "../storage";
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

export async function providerCredential(providerId: string) {
  return (await storage.providerCredentials.get())[providerId];
}

export async function saveProviderCredential(
  providerId: string,
  credential: TokenCredential,
) {
  await storage.providerCredentials.update((credentials) => ({
    ...credentials,
    [providerId]: credential,
  }));
}

export async function forgetProviderCredential(providerId: string) {
  await storage.providerCredentials.update((credentials) =>
    Object.fromEntries(
      Object.entries(credentials).filter(([id]) => id !== providerId),
    ),
  );
}

type Refresh = (credential: TokenCredential) => Promise<TokenCredential>;

export async function signedInKey(providerId: string, refresh: Refresh) {
  return withLock(`sign-in:${providerId}`, async () => {
    const credential = await providerCredential(providerId);
    if (!credential)
      throw new UserError(
        USER_ERROR_CODE.signInRequired,
        "Sign in to this provider again in Settings → AI providers.",
      );
    if (credential.expires - REFRESH_MARGIN_MS > Date.now())
      return credential.access;
    try {
      const next = await refresh(credential);
      await saveProviderCredential(providerId, next);
      return next.access;
    } catch (error) {
      if (
        error instanceof SignInError &&
        REJECTED_GRANT_STATUSES.includes(error.status)
      ) {
        await forgetProviderCredential(providerId);
        throw new UserError(USER_ERROR_CODE.signInRequired, error.message);
      }
      throw error;
    }
  });
}
