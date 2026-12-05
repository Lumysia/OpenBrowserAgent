import { PROVIDER_SIGN_INS } from "../provider-sign-in";
import { createPkce } from "./pkce";
import { captureRedirect } from "./redirect";
import { signInError } from "./tokens";

const OPENROUTER = PROVIDER_SIGN_INS.openrouter;

export async function signInWithOpenRouter(signal?: AbortSignal) {
  const { verifier, challenge } = await createPkce();
  const authorize = new URL(OPENROUTER.authorizeUrl);
  authorize.search = new URLSearchParams({
    callback_url: OPENROUTER.redirectUri,
    code_challenge: challenge,
    code_challenge_method: "S256",
  }).toString();
  const callback = await captureRedirect(
    authorize.toString(),
    OPENROUTER.redirectUri,
    signal,
  );
  const code = callback.searchParams.get("code");
  if (!code)
    throw signInError(0, { error: callback.searchParams.get("error") });
  const response = await fetch(OPENROUTER.tokenUrl, {
    method: "POST",
    headers: { accept: "application/json", "content-type": "application/json" },
    body: JSON.stringify({
      code,
      code_verifier: verifier,
      code_challenge_method: "S256",
    }),
  });
  const data: unknown = await response.json().catch(() => undefined);
  const key = (data as { key?: unknown } | undefined)?.key;
  if (!response.ok || typeof key !== "string" || !key)
    throw signInError(response.status, data);
  return key;
}
