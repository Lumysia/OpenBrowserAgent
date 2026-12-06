type SignInDefinition = {
  catalog: string;
  label: string;
  authorizeUrl: string;
  tokenUrl: string;
  redirectUri: string;
  revokeUrl?: string;
  usageUrl?: string;
  modelCatalog?: string;
};

export const PROVIDER_SIGN_INS = {
  chatgpt: {
    catalog: "openai",
    label: "ChatGPT",
    authorizeUrl: "https://auth.openai.com/api/accounts/authorize",
    tokenUrl: "https://auth.openai.com/api/accounts/oauth/token",
    revokeUrl: "https://auth.openai.com/api/accounts/oauth/revoke",
    redirectUri: "http://127.0.0.1:1455/auth/callback",
    usageUrl: "https://chatgpt.com/settings/usage",
    modelCatalog: "openai-codex",
  },
  openrouter: {
    catalog: "openrouter",
    label: "OpenRouter",
    authorizeUrl: "https://openrouter.ai/auth",
    tokenUrl: "https://openrouter.ai/api/v1/auth/keys",
    redirectUri: "http://localhost:3000/openbrowseragent/callback",
  },
} as const satisfies Record<string, SignInDefinition>;

export type SignInId = keyof typeof PROVIDER_SIGN_INS;

export const SIGN_IN_IDS = Object.keys(PROVIDER_SIGN_INS) as SignInId[];

export function signInDefinition(id: SignInId): SignInDefinition {
  return PROVIDER_SIGN_INS[id];
}

export function catalogSignIn(
  catalog: string | undefined,
): SignInId | undefined {
  return SIGN_IN_IDS.find((id) => PROVIDER_SIGN_INS[id].catalog === catalog);
}

export function signInModelCatalog(provider: { signIn?: SignInId }) {
  return provider.signIn
    ? signInDefinition(provider.signIn).modelCatalog
    : undefined;
}
