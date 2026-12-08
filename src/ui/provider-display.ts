import type { Messages } from "../shared/i18n";
import {
  modelDisplayName,
  parseModelDisplayName,
} from "../shared/model-display";
import type { ModelConfig } from "../shared/types";
import { formatMessage } from "../shared/text";
import { providerNameDisplay } from "../shared/provider-names";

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
