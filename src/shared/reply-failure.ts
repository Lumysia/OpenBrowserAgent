import { HTTP_STATUS } from "./http-status";
import { SIGN_IN_IDS, type SignInId } from "./provider-sign-in";
import { normalizeQuota, quotaOf, type Quota } from "./quota-error";
import { recordOf } from "./values";

export const REPLY_FAILURE = {
  signIn: "signIn",
  keyRejected: "keyRejected",
  quota: "quota",
  rateLimited: "rateLimited",
  unavailable: "unavailable",
  offline: "offline",
} as const;

export type ReplyFailureKind =
  (typeof REPLY_FAILURE)[keyof typeof REPLY_FAILURE];

export type ReplyFailure = {
  kind: ReplyFailureKind;
  providerId?: string;
  signIn?: SignInId;
  missing?: true;
  retryAt?: number;
  quota?: Quota;
};

export class ReplyFailureError extends Error {
  constructor(
    message: string,
    readonly failure: ReplyFailure,
  ) {
    super(message);
    this.name = "ReplyFailureError";
  }
}

const KEY_STATUSES: number[] = [
  HTTP_STATUS.unauthorized,
  HTTP_STATUS.forbidden,
];

function retryAtOf(headers: Record<string, string>, now: number) {
  const value = Object.entries(headers).find(
    ([name]) => name.toLowerCase() === "retry-after",
  )?.[1];
  if (!value) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds) && seconds >= 0) return now + seconds * 1000;
  const date = Date.parse(value);
  return Number.isFinite(date) && date > now ? date : undefined;
}

export function failureOfResponse(
  outcome: {
    response?: { status: number; headers: Record<string, string> };
    unreachable?: boolean;
    body?: unknown;
  },
  provider: { providerId?: string; signIn?: SignInId; keyless?: boolean },
  now = Date.now(),
): ReplyFailure | undefined {
  const { providerId, signIn, keyless } = provider;
  const { response } = outcome;
  const named = { ...(providerId ? { providerId } : {}) };
  if (!response)
    return outcome.unreachable
      ? { kind: REPLY_FAILURE.offline, ...named }
      : undefined;
  if (signIn && response.status === HTTP_STATUS.unauthorized)
    return { kind: REPLY_FAILURE.signIn, signIn, ...named };
  const quota = quotaOf(response.status, outcome.body, now);
  if (quota)
    return {
      kind: REPLY_FAILURE.quota,
      quota,
      ...named,
      ...(signIn ? { signIn } : {}),
    };
  if (!signIn && !keyless && KEY_STATUSES.includes(response.status))
    return { kind: REPLY_FAILURE.keyRejected, ...named };
  if (response.status === HTTP_STATUS.tooManyRequests) {
    const retryAt = retryAtOf(response.headers, now);
    return {
      kind: REPLY_FAILURE.rateLimited,
      ...named,
      ...(retryAt ? { retryAt } : {}),
    };
  }
  if (response.status >= HTTP_STATUS.serverErrorFrom)
    return { kind: REPLY_FAILURE.unavailable, ...named };
  return undefined;
}

export function signInFailure(
  providerId: string | undefined,
  signIn: SignInId | undefined,
  missing = false,
): ReplyFailure {
  return {
    kind: REPLY_FAILURE.signIn,
    ...(providerId ? { providerId } : {}),
    ...(signIn ? { signIn } : {}),
    ...(missing ? { missing: true as const } : {}),
  };
}

export function replyFailureOf(error: unknown): ReplyFailure | undefined {
  return error instanceof ReplyFailureError ? error.failure : undefined;
}

const KINDS = new Set<string>(Object.values(REPLY_FAILURE));

export function normalizeReplyFailure(
  value: unknown,
): ReplyFailure | undefined {
  const failure = recordOf(value);
  const quota = normalizeQuota(failure.quota);
  if (typeof failure.kind !== "string" || !KINDS.has(failure.kind))
    return undefined;
  if (failure.kind === REPLY_FAILURE.quota && !quota) return undefined;
  return {
    kind: failure.kind as ReplyFailureKind,
    ...(typeof failure.providerId === "string" && failure.providerId
      ? { providerId: failure.providerId }
      : {}),
    ...(SIGN_IN_IDS.includes(failure.signIn as SignInId)
      ? { signIn: failure.signIn as SignInId }
      : {}),
    ...(failure.missing === true ? { missing: true as const } : {}),
    ...(typeof failure.retryAt === "number" && Number.isFinite(failure.retryAt)
      ? { retryAt: failure.retryAt }
      : {}),
    ...(quota ? { quota } : {}),
  };
}
