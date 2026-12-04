import type { Messages } from "../shared/i18n";
import {
  modelDisplayName,
  parseModelDisplayName,
} from "../shared/model-display";
import type { ModelConfig } from "../shared/types";
import {
  PROVIDER_TYPES,
  providerType,
  type ProviderId,
} from "../shared/providers";
import { formatMessage } from "../shared/text";

export function providerTypeLabel(type: ProviderId, t: Messages) {
  const labels: Partial<Record<ProviderId, string>> = t.display.providerTypes;
  return labels[type] || providerType(type).label;
}

export function providerNameDisplay(name: string, t: Messages) {
  const type = PROVIDER_TYPES.find((id) => {
    const { label, legacyLabel } = providerType(id);
    return label === name || legacyLabel === name;
  });
  return type ? providerTypeLabel(type, t) : name;
}

export function modelNameDisplay(
  model: Pick<ModelConfig, "name" | "displayName">,
  t: Messages,
) {
  const { provider, label } = parseModelDisplayName(model);
  return provider
    ? modelDisplayName(providerNameDisplay(provider, t), label)
    : label;
}

export function providerConsentAgreement(
  host: string,
  messages: Messages["providerConsent"],
) {
  return formatMessage(messages.agreement, { host });
}
