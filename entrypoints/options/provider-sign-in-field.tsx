import { useRef, useState } from "react";
import { ExternalLink, Loader2, LogIn, LogOut } from "lucide-react";
import type { Messages } from "../../src/shared/i18n";
import {
  catalogSignIn,
  signInDefinition,
} from "../../src/shared/provider-sign-in";
import {
  signInProvider,
  signOutProvider,
} from "../../src/shared/sign-in/flows";
import { SignInCancelled } from "../../src/shared/sign-in/redirect";
import { storage } from "../../src/shared/storage";
import { openOrFocusUrl } from "../../src/shared/tab-navigation";
import { errorMessage } from "../../src/shared/error-message";
import { formatMessage } from "../../src/shared/text";
import type { ProviderConfig } from "../../src/shared/types";
import { Button, Feedback } from "../../src/ui/components";
import { useStoredState } from "../../src/ui/useStoredState";

export function ProviderSignInField({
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
  const p = t.providerSignIn;
  const [credentials] = useStoredState(storage.providerCredentials);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const abort = useRef<AbortController | undefined>(undefined);
  const id = catalogSignIn(draft.catalog);
  if (!id) return null;
  const { label, usageUrl } = signInDefinition(id);
  const credential = credentials?.[providerId];
  const signedIn = draft.signIn === id && credential?.signIn === id;

  async function signIn() {
    if (!id) return;
    abort.current = new AbortController();
    setPending(true);
    setError("");
    try {
      const patch = await signInProvider(id, providerId, abort.current.signal);
      onDraftChange({ ...draft, ...patch });
    } catch (failure) {
      if (!(failure instanceof SignInCancelled))
        setError(formatMessage(p.failed, { message: errorMessage(failure) }));
    } finally {
      setPending(false);
    }
  }

  async function signOut() {
    await signOutProvider(providerId);
    onDraftChange({ ...draft, signIn: undefined });
  }

  if (signedIn)
    return (
      <div className="provider-sign-in">
        <p className="provider-sign-in-status">
          {credential.account
            ? formatMessage(p.signedInAs, { account: credential.account })
            : formatMessage(p.signedIn, { name: label })}
        </p>
        <div className="provider-sign-in-actions">
          {usageUrl && (
            <Button
              variant="ghost"
              size="sm"
              type="button"
              onClick={() => void openOrFocusUrl(usageUrl)}
            >
              <ExternalLink size={14} /> {p.manageUsage}
            </Button>
          )}
          <Button
            variant="ghost"
            size="sm"
            type="button"
            onClick={() => void signOut()}
          >
            <LogOut size={14} /> {p.signOut}
          </Button>
        </div>
      </div>
    );

  return (
    <div className="provider-sign-in">
      <div className="provider-sign-in-actions">
        <Button type="button" disabled={pending} onClick={() => void signIn()}>
          {pending ? (
            <Loader2 size={16} className="spin" />
          ) : (
            <LogIn size={16} />
          )}
          {formatMessage(draft.signIn ? p.signInAgain : p.continueWith, {
            name: label,
          })}
        </Button>
        {pending && (
          <Button
            variant="ghost"
            size="sm"
            type="button"
            onClick={() => abort.current?.abort()}
          >
            {t.common.cancel}
          </Button>
        )}
      </div>
      <p className="muted">{pending ? p.waiting : p.orApiKey}</p>
      {error && <Feedback error>{error}</Feedback>}
    </div>
  );
}
