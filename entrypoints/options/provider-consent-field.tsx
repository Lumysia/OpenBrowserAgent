import { Shield, ShieldCheck } from "lucide-react";
import type { Messages } from "../../src/shared/i18n";
import {
  providerConsentHost,
  providerHasConsent,
  providerHasCredential,
  providerNeedsConsent,
  withProviderConsent,
} from "../../src/shared/provider-consent";
import type { ProviderConfig } from "../../src/shared/types";
import { Button } from "../../src/ui/components";

export function ProviderConsentField({
  t,
  draft,
  onDraftChange,
}: {
  t: Messages;
  draft: ProviderConfig;
  onDraftChange: (value: ProviderConfig) => void;
}) {
  const host = providerConsentHost(draft);
  if (!providerNeedsConsent(draft))
    return host ? (
      <p className="muted provider-consent-note">
        {t.providerConsent.localEndpoint.replace("{host}", host)}
      </p>
    ) : null;
  const allowed = providerHasConsent(draft);
  const needsAnswer = !allowed && providerHasCredential(draft);
  return (
    <div
      className={`provider-consent-status${allowed ? "" : " provider-consent-pending"}`}
    >
      {allowed ? (
        <ShieldCheck size={16} aria-hidden="true" />
      ) : (
        <Shield size={16} aria-hidden="true" />
      )}
      <span className="provider-consent-summary">
        {t.providerConsent.disclosure.replace("{host}", host)}
      </span>
      {allowed && (
        <Button
          variant="ghost"
          size="sm"
          className="ui-button-flush"
          onClick={() => onDraftChange(withProviderConsent(draft, false))}
        >
          {t.providerConsent.withdraw}
        </Button>
      )}
      {needsAnswer && (
        <Button
          variant="outline"
          size="sm"
          onClick={() => onDraftChange(withProviderConsent(draft, true))}
        >
          {t.providerConsent.allow}
        </Button>
      )}
    </div>
  );
}
