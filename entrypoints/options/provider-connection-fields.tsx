import type { Messages } from "../../src/shared/i18n";
import { withProviderConsent } from "../../src/shared/provider-consent";
import { providerType } from "../../src/shared/providers";
import { providerBaseUrlPlacement } from "../../src/shared/provider-traits";
import type { ProviderConfig } from "../../src/shared/types";
import { Input, Label } from "../../src/ui/components";
import { ProviderAdvanced } from "./provider-advanced";
import { ProviderBaseUrl } from "./provider-base-url";
import { ProviderConsentField } from "./provider-consent-field";
import { ProviderSignInField } from "./provider-sign-in-field";
import { usesSignInToken } from "../../src/shared/sign-in/flows";

export function ProviderConnectionFields({
  t,
  providerId,
  saved,
  draft,
  keyUnsaved,
  onDraftChange,
}: {
  t: Messages;
  providerId: string;
  saved: ProviderConfig;
  draft: ProviderConfig;
  keyUnsaved: boolean;
  onDraftChange: (value: ProviderConfig) => void;
}) {
  const provider = draft.type || "openai";
  return (
    <>
      {providerBaseUrlPlacement(draft) === "main" && (
        <ProviderBaseUrl t={t} value={draft} onChange={onDraftChange} />
      )}
      <ProviderSignInField
        t={t}
        providerId={providerId}
        draft={draft}
        onDraftChange={onDraftChange}
      />
      {!providerType(provider).keyless && !usesSignInToken(draft) && (
        <Label>
          {t.options.apiKey}
          <Input
            type="password"
            value={draft.apiKey || ""}
            onChange={(event) =>
              onDraftChange({ ...draft, apiKey: event.target.value })
            }
          />
        </Label>
      )}
      <ProviderConsentField
        t={t}
        saved={saved}
        draft={draft}
        dirty={keyUnsaved}
        onDraftChange={onDraftChange}
        onWithdraw={() => onDraftChange(withProviderConsent(draft, false))}
      />
      <ProviderAdvanced t={t} value={draft} onChange={onDraftChange} />
    </>
  );
}
