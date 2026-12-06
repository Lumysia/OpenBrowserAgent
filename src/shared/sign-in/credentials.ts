import { SIGN_IN_IDS, type SignInId } from "../provider-sign-in";
import { recordOf } from "../values";

export type TokenCredential = {
  signIn: SignInId;
  access: string;
  refresh: string;
  expires: number;
  clientId: string;
  account?: string;
};

export type ProviderCredentials = Record<string, TokenCredential>;

export function normalizeProviderCredentials(
  value: ProviderCredentials,
): ProviderCredentials {
  return Object.fromEntries(
    Object.entries(recordOf(value)).filter(([, entry]) => {
      const credential = recordOf(entry);
      return (
        SIGN_IN_IDS.includes(credential.signIn as SignInId) &&
        typeof credential.access === "string" &&
        typeof credential.refresh === "string" &&
        typeof credential.clientId === "string" &&
        Number.isFinite(credential.expires)
      );
    }),
  ) as ProviderCredentials;
}
