import type { SignInId } from "../provider-sign-in";
import type { ProviderConfig } from "../types";
import { refreshChatGPT, revokeChatGPT, signInWithChatGPT } from "./chatgpt";
import { signInWithOpenRouter } from "./openrouter";
import {
  forgetProviderCredential,
  oauthHostId,
  providerCredential,
  saveProviderCredential,
  signedInKey,
  SIGN_IN_PORTS,
  withSignInLock,
  type SignInPorts,
  type TokenCredential,
} from "./tokens";

type SignInFlow = {
  signIn: (
    providerId: string,
    signal?: AbortSignal,
  ) => Promise<Partial<ProviderConfig>>;
  refresh?: (credential: TokenCredential) => Promise<TokenCredential>;
  revoke?: (credential: TokenCredential) => Promise<void>;
};

const SIGN_IN_FLOWS: Record<SignInId, SignInFlow> = {
  chatgpt: {
    signIn: async (providerId, signal) => {
      const credential = await signInWithChatGPT(await oauthHostId(), signal);
      await saveProviderCredential(providerId, credential);
      return { signIn: "chatgpt", apiKey: "" };
    },
    refresh: refreshChatGPT,
    revoke: revokeChatGPT,
  },
  openrouter: {
    signIn: async (_providerId, signal) => ({
      apiKey: await signInWithOpenRouter(signal),
    }),
  },
};

export function usesSignInToken(config: Pick<ProviderConfig, "signIn">) {
  return !!config.signIn && !!SIGN_IN_FLOWS[config.signIn]?.refresh;
}

export async function providerRequestKey(
  providerId: string,
  config: Pick<ProviderConfig, "signIn" | "apiKey">,
) {
  const refresh = config.signIn && SIGN_IN_FLOWS[config.signIn]?.refresh;
  return refresh ? signedInKey(providerId, refresh) : config.apiKey || "";
}

export function signInProvider(
  signIn: SignInId,
  providerId: string,
  signal?: AbortSignal,
) {
  return SIGN_IN_FLOWS[signIn].signIn(providerId, signal);
}

export function signOutProvider(
  providerId: string,
  ports: SignInPorts = SIGN_IN_PORTS,
) {
  return withSignInLock(providerId, async () => {
    await ports.sync();
    const credential = await providerCredential(providerId);
    if (credential)
      await SIGN_IN_FLOWS[credential.signIn]?.revoke?.(credential);
    await forgetProviderCredential(providerId);
    await ports.sync();
  });
}
