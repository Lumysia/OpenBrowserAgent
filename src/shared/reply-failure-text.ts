import { formatUpcomingTime } from "./format";
import type { Messages } from "./i18n";
import { providerNameDisplay, providerTypeLabel } from "./provider-names";
import { signInDefinition } from "./provider-sign-in";
import { QUOTA_SCOPE } from "./quota-error";
import { REPLY_FAILURE, type ReplyFailure } from "./reply-failure";
import { formatMessage } from "./text";
import type { ProviderConfig } from "./types";

export function replyFailureName(
  failure: ReplyFailure,
  providers: Record<string, ProviderConfig>,
  t: Messages,
) {
  if (failure.signIn) return signInDefinition(failure.signIn).label;
  const provider = failure.providerId
    ? providers[failure.providerId]
    : undefined;
  if (!provider) return undefined;
  return provider.label
    ? providerNameDisplay(provider.label, t)
    : providerTypeLabel(provider.type || "openai", t);
}

export function replyFailureText(
  failure: ReplyFailure,
  name: string,
  t: Messages,
  language: string,
  now = Date.now(),
) {
  const labels = t.replyFailure;
  switch (failure.kind) {
    case REPLY_FAILURE.signIn:
      return formatMessage(
        failure.missing ? labels.signInMissing : labels.signIn,
        { name },
      );
    case REPLY_FAILURE.keyRejected:
      return formatMessage(labels.keyRejected, { name });
    case REPLY_FAILURE.quota:
      if (failure.quota?.scope === QUOTA_SCOPE.workspace)
        return formatMessage(labels.quotaWorkspace, { name });
      if (failure.quota?.scope === QUOTA_SCOPE.credit)
        return formatMessage(labels.quotaCredit, { name });
      return failure.quota?.resetsAt && failure.quota.resetsAt > now
        ? formatMessage(labels.quotaPlanResets, {
            name,
            time: formatUpcomingTime(language, failure.quota.resetsAt, now),
          })
        : formatMessage(labels.quotaPlan, { name });
    case REPLY_FAILURE.rateLimited:
      return failure.retryAt && failure.retryAt > now
        ? formatMessage(labels.rateLimitedAt, {
            name,
            time: formatUpcomingTime(language, failure.retryAt, now),
          })
        : formatMessage(labels.rateLimited, { name });
    case REPLY_FAILURE.unavailable:
      return formatMessage(labels.unavailable, { name });
    case REPLY_FAILURE.offline:
      return formatMessage(labels.offline, { name });
  }
}
