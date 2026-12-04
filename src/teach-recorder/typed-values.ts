import {
  redactStrings,
  typedFingerprint,
  typedForm,
} from "../shared/teach/redact";
import type { TeachPageConfig } from "../shared/teach/page-protocol";

export function typedValues(earlier: TeachPageConfig["typed"]) {
  const forms = new Set<string>();
  let added: string[] = [];
  return {
    add(value: string, secret: boolean) {
      const form = typedForm(value);
      if (!form || forms.has(form)) return;
      forms.add(form);
      if (!secret) added.push(typedFingerprint(earlier.key, value));
    },
    redact<T>(value: T): T {
      return redactStrings(value, {
        forms: [...forms],
        key: earlier.key,
        fingerprints: earlier.fingerprints,
      });
    },
    take() {
      const taken = added;
      added = [];
      return taken;
    },
    clear() {
      forms.clear();
      added = [];
    },
  };
}
