import { PROVIDER_SIGN_INS } from "../provider-sign-in";
import { createPkce, jwtClaims, randomValue } from "./pkce";
import { captureRedirect } from "./redirect";
import type { TokenCredential } from "./credentials";
import { signInError } from "./tokens";

const CHATGPT = PROVIDER_SIGN_INS.chatgpt;
const DYNAMIC_CLIENT_ID = "dynamic_agent_client";
const AGENT_NAME = "OpenBrowserAgent";
const RESOURCE = "https://api.openai.com/v1";
const DIRECT_TOKEN_SCOPE = "chatgpt.tokens.use.direct";
const SCOPE = `openid profile email offline_access resource.invoke ${DIRECT_TOKEN_SCOPE}`;

type TokenResponse = Record<string, unknown>;

async function requestToken(url: string, body: URLSearchParams) {
  const response = await fetch(url, {
    method: "POST",
    headers: {
      accept: "application/json",
      "content-type": "application/x-www-form-urlencoded",
    },
    body,
  });
  const data: unknown = await response.json().catch(() => undefined);
  if (!response.ok) throw signInError(response.status, data);
  if (!data || typeof data !== "object") throw signInError(response.status);
  return data as TokenResponse;
}

function tokenCredential(
  token: TokenResponse,
  clientId: string,
  account?: string,
): TokenCredential {
  const { access_token, refresh_token, expires_in, scope } = token;
  if (
    typeof access_token !== "string" ||
    typeof refresh_token !== "string" ||
    typeof expires_in !== "number" ||
    typeof scope !== "string" ||
    !scope.split(/\s+/).includes(DIRECT_TOKEN_SCOPE)
  )
    throw signInError(200, token);
  return {
    signIn: "chatgpt",
    access: access_token,
    refresh: refresh_token,
    expires: Date.now() + expires_in * 1000,
    clientId,
    account,
  };
}

export async function signInWithChatGPT(
  hostId: string,
  signal?: AbortSignal,
): Promise<TokenCredential> {
  const { verifier, challenge } = await createPkce();
  const state = randomValue();
  const authorize = new URL(CHATGPT.authorizeUrl);
  authorize.search = new URLSearchParams({
    client_id: DYNAMIC_CLIENT_ID,
    agent_name_hint: AGENT_NAME,
    ext_agent_host_id: `urn:uuid:${hostId}`,
    response_type: "code",
    redirect_uri: CHATGPT.redirectUri,
    resource: RESOURCE,
    scope: SCOPE,
    state,
    code_challenge: challenge,
    code_challenge_method: "S256",
    nonce: randomValue(),
  }).toString();
  const callback = await captureRedirect(
    authorize.toString(),
    CHATGPT.redirectUri,
    signal,
  );
  const code = callback.searchParams.get("code");
  const clientId = callback.searchParams.get("client_id")?.trim();
  if (callback.searchParams.get("state") !== state || !code || !clientId)
    throw signInError(0, { error: callback.searchParams.get("error") });
  const token = await requestToken(
    CHATGPT.tokenUrl,
    new URLSearchParams({
      grant_type: "authorization_code",
      client_id: clientId,
      code,
      code_verifier: verifier,
      redirect_uri: CHATGPT.redirectUri,
      resource: RESOURCE,
    }),
  );
  const claims =
    typeof token.id_token === "string" ? jwtClaims(token.id_token) : {};
  const account = typeof claims.email === "string" ? claims.email : undefined;
  return tokenCredential(token, clientId, account);
}

export async function refreshChatGPT(
  credential: TokenCredential,
): Promise<TokenCredential> {
  const token = await requestToken(
    CHATGPT.tokenUrl,
    new URLSearchParams({
      grant_type: "refresh_token",
      client_id: credential.clientId,
      refresh_token: credential.refresh,
      resource: RESOURCE,
    }),
  );
  return tokenCredential(token, credential.clientId, credential.account);
}

export async function revokeChatGPT(credential: TokenCredential) {
  await fetch(CHATGPT.revokeUrl, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: credential.clientId,
      token: credential.refresh,
      token_type_hint: "refresh_token",
    }),
  }).catch(() => undefined);
}
