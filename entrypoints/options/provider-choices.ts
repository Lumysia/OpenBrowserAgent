import type { Messages } from "../../src/shared/i18n";
import {
  catalogProvider,
  catalogProviders,
} from "../../src/shared/provider-catalog";
import {
  PROVIDER_SIGN_INS,
  SIGN_IN_IDS,
} from "../../src/shared/provider-sign-in";
import {
  ADD_PROVIDER_TYPES,
  providerType,
  type ProviderId,
} from "../../src/shared/providers";
import { providerTypeLabel } from "../../src/shared/provider-names";

export type ProviderChoice = {
  key: string;
  type: ProviderId;
  catalog?: string;
  baseUrl?: string;
  label: string;
  detail?: string;
  signIn?: boolean;
};

export type ProviderChoiceGroup = {
  heading: string;
  choices: ProviderChoice[];
};

function hostOf(url: string | undefined) {
  try {
    return url ? new URL(url).host : undefined;
  } catch {
    return undefined;
  }
}

export function providerChoiceGroups(t: Messages): ProviderChoiceGroup[] {
  const signIn = SIGN_IN_IDS.flatMap((id): ProviderChoice[] => {
    const { catalog, label } = PROVIDER_SIGN_INS[id];
    const entry = catalogProvider(catalog);
    return entry
      ? [
          {
            key: `sign-in:${id}`,
            type: entry.type,
            catalog,
            baseUrl: entry.baseUrl,
            label,
            detail: entry.host,
            signIn: true,
          },
        ]
      : [];
  });
  const providers = catalogProviders().map((entry): ProviderChoice => ({
    key: `catalog:${entry.id}`,
    type: entry.type,
    catalog: entry.id,
    baseUrl: entry.baseUrl,
    label: entry.name,
    detail: entry.host,
  }));
  const custom = ADD_PROVIDER_TYPES.map((type): ProviderChoice => ({
    key: `custom:${type}`,
    type,
    label: providerTypeLabel(type, t),
    detail: hostOf(providerType(type).defaultBaseUrl),
  }));
  const p = t.providerSignIn;
  return [
    { heading: p.groupSignIn, choices: signIn },
    { heading: p.groupProviders, choices: providers },
    { heading: p.groupCustom, choices: custom },
  ];
}
