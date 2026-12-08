import { HTTP_STATUS } from "./http-status";
import { recordOf } from "./values";

export const QUOTA_SCOPE = {
  plan: "plan",
  workspace: "workspace",
  credit: "credit",
} as const;

export type QuotaScope = (typeof QUOTA_SCOPE)[keyof typeof QUOTA_SCOPE];

export type Quota = { scope: QuotaScope; resetsAt?: number };

const CODED_STATUSES: number[] = [
  HTTP_STATUS.paymentRequired,
  HTTP_STATUS.forbidden,
  HTTP_STATUS.tooManyRequests,
];

type MessageQuota = {
  status: number;
  type: string;
  opening: string;
  scope: QuotaScope;
};

const MESSAGE_QUOTAS: readonly MessageQuota[] = [
  {
    status: HTTP_STATUS.badRequest,
    type: "invalid_request_error",
    opening: "your credit balance is too low",
    scope: QUOTA_SCOPE.credit,
  },
];

const GOOGLE_EXHAUSTED_STATUS = "RESOURCE_EXHAUSTED";
const GOOGLE_QUOTA_FAILURE = "type.googleapis.com/google.rpc.QuotaFailure";
const DAILY_QUOTA_ID = /PerDay/;
const NO_ALLOWANCE = "0";

const QUOTA_CODES: Record<string, QuotaScope> = {
  usage_limit_reached: QUOTA_SCOPE.plan,
  subscription_sharing_usage_limit_exceeded: QUOTA_SCOPE.plan,
  GoUsageLimitError: QUOTA_SCOPE.plan,
  FreeUsageLimitError: QUOTA_SCOPE.plan,
  "1308": QUOTA_SCOPE.plan,
  subscription_sharing_workplace_individual_usage_limit_exceeded:
    QUOTA_SCOPE.workspace,
  insufficient_quota: QUOTA_SCOPE.credit,
  billing_hard_limit_reached: QUOTA_SCOPE.credit,
};

const EPOCH_MS_FLOOR = 1e11;

function errorFields(body: unknown) {
  const root = recordOf(body);
  const nested = recordOf(root.error);
  return Object.keys(nested).length ? nested : root;
}

function scopeOf(body: unknown, fields: Record<string, unknown>) {
  for (const value of [fields.code, fields.type, recordOf(body).error]) {
    if (typeof value !== "string" && typeof value !== "number") continue;
    const scope = Object.hasOwn(QUOTA_CODES, String(value))
      ? QUOTA_CODES[String(value)]
      : undefined;
    if (scope) return scope;
  }
  return undefined;
}

function googleScope(fields: Record<string, unknown>) {
  if (fields.status !== GOOGLE_EXHAUSTED_STATUS) return undefined;
  const details = Array.isArray(fields.details) ? fields.details : [];
  const spent = details
    .map(recordOf)
    .filter((detail) => detail["@type"] === GOOGLE_QUOTA_FAILURE)
    .flatMap((detail) =>
      Array.isArray(detail.violations) ? detail.violations.map(recordOf) : [],
    )
    .some(
      ({ quotaId, quotaValue }) =>
        (typeof quotaId === "string" && DAILY_QUOTA_ID.test(quotaId)) ||
        String(quotaValue) === NO_ALLOWANCE,
    );
  return spent ? QUOTA_SCOPE.credit : undefined;
}

function messageScope(status: number, fields: Record<string, unknown>) {
  const message =
    typeof fields.message === "string" ? fields.message.toLowerCase() : "";
  return MESSAGE_QUOTAS.find(
    (quota) =>
      quota.status === status &&
      quota.type === fields.type &&
      message.startsWith(quota.opening),
  )?.scope;
}

function secondsOf(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && value > 0
    ? value
    : undefined;
}

function resetOf(fields: Record<string, unknown>, now: number) {
  const at = secondsOf(fields.resets_at);
  const resetAt = at && (at < EPOCH_MS_FLOOR ? at * 1000 : at);
  if (resetAt && resetAt > now) return resetAt;
  const after = secondsOf(fields.resets_in_seconds);
  return after ? now + after * 1000 : undefined;
}

export function quotaOf(
  status: number,
  body: unknown,
  now: number,
): Quota | undefined {
  const fields = errorFields(body);
  const scope = CODED_STATUSES.includes(status)
    ? (scopeOf(body, fields) ??
      googleScope(fields) ??
      (status === HTTP_STATUS.paymentRequired ? QUOTA_SCOPE.credit : undefined))
    : messageScope(status, fields);
  if (!scope) return undefined;
  const resetsAt =
    scope === QUOTA_SCOPE.plan ? resetOf(fields, now) : undefined;
  return { scope, ...(resetsAt ? { resetsAt } : {}) };
}

export function normalizeQuota(value: unknown): Quota | undefined {
  const { scope, resetsAt } = recordOf(value);
  if (!Object.values(QUOTA_SCOPE).includes(scope as QuotaScope))
    return undefined;
  return {
    scope: scope as QuotaScope,
    ...(typeof resetsAt === "number" && Number.isFinite(resetsAt)
      ? { resetsAt }
      : {}),
  };
}
