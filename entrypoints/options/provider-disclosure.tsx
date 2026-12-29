import type { Messages } from "../../src/shared/i18n";
import { providerHost } from "../../src/shared/provider-host";
import type { ProviderConfig } from "../../src/shared/types";
import { formatMessage } from "../../src/shared/text";

export function ProviderDisclosure({
  t,
  provider,
}: {
  t: Messages;
  provider: ProviderConfig;
}) {
  const { host, local } = providerHost(provider);
  if (!host) return null;
  const text = t.providerDisclosure;
  return (
    <p className="muted provider-disclosure">
      {formatMessage(local ? text.local : text.remote, { host })}
    </p>
  );
}
