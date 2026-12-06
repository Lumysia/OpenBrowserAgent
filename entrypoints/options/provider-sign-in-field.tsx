import { useRef, useState } from "react";
import { ExternalLink, Loader2, LogIn, LogOut } from "lucide-react";
import type { Messages } from "../../src/shared/i18n";
import { signInDefinition } from "../../src/shared/provider-sign-in";
import {
  signInProvider,
  signOutProvider,
} from "../../src/shared/sign-in/flows";
import { SignInCancelled } from "../../src/shared/sign-in/redirect";
import { openOrFocusUrl } from "../../src/shared/tab-navigation";
import { errorMessage } from "../../src/shared/error-message";
import { formatMessage } from "../../src/shared/text";
import type { ProviderConfig } from "../../src/shared/types";
import { Button, Feedback } from "../../src/ui/components";
import { useSyncKeysLocked } from "../../src/ui/use-sync-keys-locked";
import {
  useKeysNotSynced,
  useSignInState,
} from "../../src/ui/use-sign-in-state";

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
  const { id, credential, signedIn } = useSignInState(providerId, draft);
  const keysLocked = useSyncKeysLocked();
  const keysNotSynced = useKeysNotSynced();
  const [pending, setPending] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState("");
  const abort = useRef<AbortController | undefined>(undefined);
  const latest = useRef(draft);
  latest.current = draft;
  if (!id) return null;
  const { label, usageUrl } = signInDefinition(id);

  async function signIn() {
    if (!id) return;
    abort.current = new AbortController();
    setPending(true);
    setError("");
    try {
      const patch = await signInProvider(id, providerId, abort.current.signal);
      onDraftChange({ ...latest.current, ...patch });
    } catch (failure) {
      if (!(failure instanceof SignInCancelled))
        setError(formatMessage(p.failed, { message: errorMessage(failure) }));
    } finally {
      setPending(false);
    }
  }

  async function signOut() {
    setSigningOut(true);
    setError("");
    try {
      await signOutProvider(providerId);
      onDraftChange({ ...latest.current, signIn: undefined });
    } catch (failure) {
      setError(errorMessage(failure));
    } finally {
      setSigningOut(false);
    }
  }

  if (signedIn)
    return (
      <div className="provider-sign-in">
        <p className="provider-sign-in-status">
          {credential?.account
            ? formatMessage(p.signedInAs, { account: credential.account })
            : formatMessage(p.signedIn, { name: label })}
        </p>
        {keysNotSynced && <p className="muted">{p.keysOffHint}</p>}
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
            disabled={signingOut}
            onClick={() => void signOut()}
          >
            {signingOut ? (
              <Loader2 size={14} className="spin" />
            ) : (
              <LogOut size={14} />
            )}{" "}
            {p.signOut}
          </Button>
        </div>
        {error && <Feedback error>{error}</Feedback>}
      </div>
    );

  return (
    <div className="provider-sign-in">
      {draft.signIn && (
        <p className="provider-sign-in-status">
          {keysLocked && !credential
            ? t.setup.keysLocked
            : formatMessage(p.signedOut, { name: label })}
        </p>
      )}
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
