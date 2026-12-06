import type { Messages } from "../../src/shared/i18n";
import { withConsentFromEdit } from "../../src/shared/provider-consent";
import { providerType } from "../../src/shared/providers";
import { providerBaseUrlPlacement } from "../../src/shared/provider-traits";
import type { ProviderConfig } from "../../src/shared/types";
import { Input, Label } from "../../src/ui/components";
import { ProviderAdvanced } from "./provider-advanced";
import { ProviderBaseUrl } from "./provider-base-url";
import { ProviderConsentField } from "./provider-consent-field";
import { ProviderSignInField } from "./provider-sign-in-field";
import { signOutProvider } from "../../src/shared/sign-in/flows";
import { useSignInState } from "../../src/ui/use-sign-in-state";

export function ProviderConnectionFields({
  t,
  providerId,
  draft,
  onDraftChange,
}: {
  t: Messages;
  providerId: string;
  draft: ProviderConfig;
  onDraftChange: (value: ProviderConfig) => void;
}) {
  const provider = draft.type || "openai";
  const { signedIn } = useSignInState(providerId, draft);
  const change = (next: ProviderConfig) =>
    onDraftChange(withConsentFromEdit(draft, next));
  return (
    <>
      {providerBaseUrlPlacement(draft) === "main" && (
        <ProviderBaseUrl t={t} value={draft} onChange={change} />
      )}
      <ProviderSignInField
        t={t}
        providerId={providerId}
        draft={draft}
        onDraftChange={change}
      />
      {!providerType(provider).keyless && !signedIn && (
        <Label>
          {t.options.apiKey}
          <Input
            type="password"
            value={draft.apiKey || ""}
            onChange={(event) => {
              const apiKey = event.target.value;
              if (apiKey && draft.signIn)
                void signOutProvider(providerId).catch(() => undefined);
              change({
                ...draft,
                apiKey,
                ...(apiKey ? { signIn: undefined } : {}),
              });
            }}
          />
        </Label>
      )}
      <ProviderConsentField t={t} draft={draft} onDraftChange={onDraftChange} />
      <ProviderAdvanced t={t} value={draft} onChange={change} />
    </>
  );
}
