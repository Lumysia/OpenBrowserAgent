import { useEffect, useRef, useState } from "react";
import { providerHasConsent } from "../../src/shared/provider-consent";
import { normalizeProviderConfig } from "../../src/shared/provider-instances";
import { sameJson } from "../../src/shared/sync/codec";
import type { ProviderConfig } from "../../src/shared/types";
import { useAutoSave } from "../../src/ui/use-auto-save";

export function useProviderDraft(
  providerId: string,
  value: ProviderConfig,
  onChange: (value: ProviderConfig) => void,
) {
  const [draft, setDraft] = useState(value);
  const consentMissing = !providerHasConsent(draft);
  const toSave = consentMissing ? { ...draft, apiKey: value.apiKey } : draft;
  const lastSaved = useRef(value);

  useEffect(() => {
    if (sameJson(value, lastSaved.current)) return;
    lastSaved.current = value;
    setDraft(value);
  }, [value]);

  useAutoSave(toSave, value, (next) => {
    lastSaved.current = normalizeProviderConfig(providerId, next);
    onChange(next);
  });

  return {
    draft,
    setDraft,
    keyUnsaved: (draft.apiKey || "") !== (value.apiKey || ""),
  };
}
