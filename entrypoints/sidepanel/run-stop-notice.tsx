import { useState } from "react";
import {
  CircleAlert,
  CircleStop,
  ExternalLink,
  Loader2,
  LogIn,
  Play,
  RotateCcw,
  Scissors,
} from "lucide-react";
import { providerOptionsHash } from "../../src/shared/config";
import { formatUpcomingTime } from "../../src/shared/format";
import { signInDefinition } from "../../src/shared/provider-sign-in";
import {
  REPLY_FAILURE,
  type ReplyFailure,
} from "../../src/shared/reply-failure";
import { QUOTA_SCOPE } from "../../src/shared/quota-error";
import { RUN_STOP_REASON, type replyCutOff } from "../../src/shared/run-stop";
import { signInProvider } from "../../src/shared/sign-in/flows";
import { SignInCancelled } from "../../src/shared/sign-in/redirect";
import { storage } from "../../src/shared/storage";
import {
  openOrFocusOptions,
  openOrFocusUrl,
} from "../../src/shared/tab-navigation";
import { formatMessage } from "../../src/shared/text";
import { Button, Feedback } from "../../src/ui/components";
import {
  providerNameDisplay,
  providerTypeLabel,
} from "../../src/ui/provider-display";
import { UI_STATE, stateWhen } from "../../src/ui/ui-state";
import { useLocale, useMessages } from "../../src/ui/messages";
import { useStoredState } from "../../src/ui/useStoredState";

const ICONS = {
  [RUN_STOP_REASON.length]: Scissors,
  [RUN_STOP_REASON.aborted]: CircleStop,
  [RUN_STOP_REASON.error]: CircleAlert,
};

function useFailureName(failure: ReplyFailure | undefined) {
  const t = useMessages();
  const [providers] = useStoredState(storage.provider);
  if (failure?.signIn) return signInDefinition(failure.signIn).label;
  if (!failure?.providerId) return undefined;
  if (!providers) return null;
  const provider = providers[failure.providerId];
  if (!provider) return undefined;
  return provider.label
    ? providerNameDisplay(provider.label, t)
    : providerTypeLabel(provider.type || "openai", t);
}

function useFailureText(failure: ReplyFailure | undefined) {
  const t = useMessages();
  const locale = useLocale();
  const name = useFailureName(failure);
  if (name === null) return null;
  if (!failure || !name) return undefined;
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
      switch (failure.quota?.scope) {
        case QUOTA_SCOPE.workspace:
          return formatMessage(labels.quotaWorkspace, { name });
        case QUOTA_SCOPE.credit:
          return formatMessage(labels.quotaCredit, { name });
        default:
          return failure.quota?.resetsAt && failure.quota.resetsAt > Date.now()
            ? formatMessage(labels.quotaPlanResets, {
                name,
                time: formatUpcomingTime(locale, failure.quota.resetsAt),
              })
            : formatMessage(labels.quotaPlan, { name });
      }
    case REPLY_FAILURE.rateLimited:
      return failure.retryAt && failure.retryAt > Date.now()
        ? formatMessage(labels.rateLimitedAt, {
            name,
            time: formatUpcomingTime(locale, failure.retryAt),
          })
        : formatMessage(labels.rateLimited, { name });
    case REPLY_FAILURE.unavailable:
      return formatMessage(labels.unavailable, { name });
    case REPLY_FAILURE.offline:
      return formatMessage(labels.offline, { name });
  }
}

function FailureAction({
  failure,
  onRetry,
}: {
  failure: ReplyFailure;
  onRetry?: () => void;
}) {
  const t = useMessages();
  const labels = t.replyFailure;
  const [pending, setPending] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const { signIn, providerId } = failure;

  async function signInAgain() {
    if (!signIn || !providerId) return;
    setPending(true);
    try {
      await signInProvider(signIn, providerId);
      setSignedIn(true);
    } catch (error) {
      if (!(error instanceof SignInCancelled)) console.warn(error);
    } finally {
      setPending(false);
    }
  }

  if (
    failure.kind === REPLY_FAILURE.signIn &&
    !signedIn &&
    signIn &&
    providerId
  )
    return (
      <Button size="sm" disabled={pending} onClick={() => void signInAgain()}>
        {pending ? (
          <Loader2 size={14} className="spin" aria-hidden />
        ) : (
          <LogIn size={14} aria-hidden />
        )}
        {labels.signInAgain}
      </Button>
    );
  if (failure.kind === REPLY_FAILURE.keyRejected && providerId)
    return (
      <Button
        variant="outline"
        size="sm"
        onClick={() => void openOrFocusOptions(providerOptionsHash(providerId))}
      >
        {labels.openKey}
      </Button>
    );
  if (failure.kind === REPLY_FAILURE.quota) {
    const usageUrl =
      failure.quota?.scope === QUOTA_SCOPE.plan && signIn
        ? signInDefinition(signIn).usageUrl
        : undefined;
    return usageUrl ? (
      <Button
        variant="outline"
        size="sm"
        onClick={() => void openOrFocusUrl(usageUrl)}
      >
        <ExternalLink size={14} aria-hidden />
        {t.providerSignIn.manageUsage}
      </Button>
    ) : null;
  }
  if (!onRetry) return null;
  return (
    <Button variant="outline" size="sm" onClick={onRetry}>
      <RotateCcw size={14} aria-hidden />
      {labels.retry}
    </Button>
  );
}

export function RunStopNotice({
  cut,
  onContinue,
  onRetry,
}: {
  cut: NonNullable<ReturnType<typeof replyCutOff>>;
  onContinue?: () => void;
  onRetry?: () => void;
}) {
  const t = useMessages();
  const labels = t.sidepanel.runStop;
  const error = cut.reason === RUN_STOP_REASON.error;
  const failureText = useFailureText(cut.failure);
  if (failureText === null) return null;
  const failed = error && !!cut.failure && !!failureText;
  const explained = !error || cut.errors.length > 0;
  const text = failed
    ? failureText
    : error
      ? cut.errors.join("\n") || labels.error
      : cut.reason === RUN_STOP_REASON.length
        ? labels.length
        : labels.aborted;
  const Icon = ICONS[cut.reason];
  return (
    <div
      className="run-stop-notice"
      data-state={stateWhen(error, UI_STATE.error)}
    >
      <Icon aria-hidden />
      <Feedback error={error} className="run-stop-notice-text">
        {text}
      </Feedback>
      {failed && cut.failure ? (
        <FailureAction failure={cut.failure} onRetry={onRetry} />
      ) : (
        onContinue &&
        explained && (
          <Button variant="outline" size="sm" onClick={onContinue}>
            <Play size={14} aria-hidden />
            {labels.continue}
          </Button>
        )
      )}
    </div>
  );
}
