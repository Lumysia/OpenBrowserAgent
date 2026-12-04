import type { ModelChoice } from "./model-choice";
import { providerType } from "./providers";
import type { ModelConfig, ProviderConfig } from "./types";

const SEPARATOR = " / ";

export function modelDisplayName(provider: string, label: string) {
  return `${provider}${SEPARATOR}${label}`;
}

function splitDisplayName(displayName: string, providerName?: string) {
  const prefix = providerName && modelDisplayName(providerName, "");
  if (prefix && displayName.startsWith(prefix))
    return { provider: providerName, label: displayName.slice(prefix.length) };
  const at = displayName.indexOf(SEPARATOR);
  if (at < 0) return { label: displayName.trim() };
  return {
    provider: displayName.slice(0, at).trim() || undefined,
    label: displayName.slice(at + SEPARATOR.length),
  };
}

export function parseModelDisplayName(
  model: Pick<ModelConfig, "name" | "displayName">,
  providerName?: string,
): { provider?: string; label: string } {
  const { provider, label } = splitDisplayName(
    model.displayName || "",
    providerName,
  );
  return { provider, label: label.trim() || model.name };
}

export function editableModelLabel(
  model: Pick<ModelConfig, "name" | "displayName">,
  providerName: string,
) {
  if (!model.displayName) return model.name;
  return splitDisplayName(model.displayName, providerName).label;
}

export function modelIdParts(modelId: string) {
  const at = modelId.indexOf(":");
  return at < 0
    ? { providerKey: modelId, name: modelId }
    : { providerKey: modelId.slice(0, at), name: modelId.slice(at + 1) };
}

export function providerDisplayName(provider: ProviderConfig) {
  return provider.label || providerType(provider.type).label;
}

export function modelChoiceLabel({ provider, model }: ModelChoice) {
  const parsed = parseModelDisplayName(model, providerDisplayName(provider));
  return {
    provider: parsed.provider || providerDisplayName(provider),
    name: parsed.label,
  };
}
