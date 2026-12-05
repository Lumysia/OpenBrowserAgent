import { Globe, Search } from "lucide-react";
import { formatCount } from "../../src/shared/i18n";
import { siteIconUrl } from "../../src/shared/favicon";
import { focusTabOrUrl } from "../../src/shared/tab-navigation";
import type { ChatSource } from "../../src/shared/types";
import {
  Button,
  Disclosure,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "../../src/ui/components";
import { useMessages } from "../../src/ui/messages";

export function SourcesRow({ sources }: { sources: ChatSource[] }) {
  const t = useMessages();
  return (
    <Disclosure
      className="sources-row"
      label={formatCount(t.sidepanel.sourcesCount, sources.length)}
      contentClassName="sources-row-list"
    >
      {sources.map((source) => (
        <Tooltip key={source.id}>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              className="sources-row-item"
              onClick={() =>
                focusTabOrUrl(source.tabId, source.url).catch(console.warn)
              }
            >
              <SourceIcon source={source} />
              <span className="sources-row-title">{source.title}</span>
              {source.kind === "search" && (
                <span className="sources-row-kind">
                  {t.sidepanel.sourceSearchResult}
                </span>
              )}
            </Button>
          </TooltipTrigger>
          <TooltipContent>{source.url || source.title}</TooltipContent>
        </Tooltip>
      ))}
    </Disclosure>
  );
}

function SourceIcon({ source }: { source: ChatSource }) {
  const icon = source.url ? siteIconUrl(source.url) : undefined;
  if (icon) return <img className="sources-row-icon" src={icon} alt="" />;
  return source.kind === "search" ? (
    <Search className="sources-row-icon" size={14} aria-hidden />
  ) : (
    <Globe className="sources-row-icon" size={14} aria-hidden />
  );
}
