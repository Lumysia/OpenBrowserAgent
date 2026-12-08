import type { Messages } from "./i18n";
import { PROVIDER_TYPES, providerType, type ProviderId } from "./providers";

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
