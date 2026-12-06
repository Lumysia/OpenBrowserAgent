import { recordOf } from "./values";

export const QUOTA_SCOPE = {
  plan: "plan",
  workspace: "workspace",
  credit: "credit",
} as const;

export type QuotaScope = (typeof QUOTA_SCOPE)[keyof typeof QUOTA_SCOPE];

export type Quota = { scope: QuotaScope; resetsAt?: number };

const PAYMENT_REQUIRED = 402;
export const QUOTA_STATUSES = [PAYMENT_REQUIRED, 403, 429];

const QUOTA_CODES: Record<string, QuotaScope> = {
  usage_limit_reached: QUOTA_SCOPE.plan,
  usage_not_included: QUOTA_SCOPE.plan,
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

function scopeOf(fields: Record<string, unknown>) {
  for (const value of [fields.code, fields.type]) {
    if (typeof value !== "string" && typeof value !== "number") continue;
    const scope = Object.hasOwn(QUOTA_CODES, String(value))
      ? QUOTA_CODES[String(value)]
      : undefined;
    if (scope) return scope;
  }
  return undefined;
}

function resetOf(fields: Record<string, unknown>, now: number) {
  const { resets_at: at, resets_in_seconds: after } = fields;
  if (typeof at === "number" && Number.isFinite(at) && at > 0) {
    const resetAt = at < EPOCH_MS_FLOOR ? at * 1000 : at;
    return resetAt > now ? resetAt : undefined;
  }
  if (typeof after === "number" && Number.isFinite(after) && after > 0)
    return now + after * 1000;
  return undefined;
}

export function quotaOf(
  status: number,
  body: unknown,
  now: number,
): Quota | undefined {
  if (!QUOTA_STATUSES.includes(status)) return undefined;
  const fields = errorFields(body);
  const scope =
    scopeOf(fields) ??
    (status === PAYMENT_REQUIRED ? QUOTA_SCOPE.credit : undefined);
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
