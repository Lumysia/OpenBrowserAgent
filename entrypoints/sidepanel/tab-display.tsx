import { ExternalLink } from "lucide-react";
import type { Messages } from "../../src/shared/i18n";
import { formatMessage } from "../../src/shared/text";
import type { AttachmentTab } from "../../src/shared/types";

export function tabTitle(tab: AttachmentTab, t: Messages) {
  return (
    tab.title ||
    tab.url ||
    formatMessage(t.sidepanel.tabFallbackTitle, { id: tab.id })
  );
}

export function TabFavicon({
  tab,
  size,
}: {
  tab: AttachmentTab;
  size: number;
}) {
  return tab.favIconUrl ? (
    <img
      src={tab.favIconUrl}
      alt=""
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
    />
  ) : (
    <ExternalLink size={size} />
  );
}
