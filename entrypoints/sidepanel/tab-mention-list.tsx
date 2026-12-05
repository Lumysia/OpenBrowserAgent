import { ExternalLink } from "lucide-react";
import { useEffect, useRef } from "react";
import { formatMessage } from "../../src/shared/text";
import type { AttachmentTab } from "../../src/shared/types";
import { ActionListItem } from "../../src/ui/components";
import { useMessages } from "../../src/ui/messages";

export function TabMentionList({
  id,
  tabs,
  selectedIds,
  activeIndex,
  onPick,
  onHover,
}: {
  id: string;
  tabs: AttachmentTab[];
  selectedIds: number[];
  activeIndex: number;
  onPick: (tab: AttachmentTab) => void;
  onHover: (index: number) => void;
}) {
  const t = useMessages();
  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    listRef.current
      ?.querySelector(`[data-index="${activeIndex}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [activeIndex]);
  if (!tabs.length)
    return <div className="composer-menu-empty">{t.sidepanel.noTabsFound}</div>;
  return (
    <div
      ref={listRef}
      id={id}
      role="listbox"
      aria-label={t.sidepanel.mentionTab}
      className="skill-picker-list"
    >
      {tabs.map((tab, index) => {
        const title =
          tab.title ||
          tab.url ||
          formatMessage(t.sidepanel.tabFallbackTitle, { id: tab.id });
        return (
          <ActionListItem
            key={tab.id}
            id={`${id}-${index}`}
            data-index={index}
            role="option"
            aria-selected={activeIndex === index}
            className="skill-picker-item"
            icon={
              tab.favIconUrl ? (
                <img
                  src={tab.favIconUrl}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <ExternalLink size={18} />
              )
            }
            title={title}
            hint={tab.url}
            active={activeIndex === index}
            checked={selectedIds.includes(tab.id)}
            onMouseDown={(event) => event.preventDefault()}
            onMouseEnter={() => onHover(index)}
            onClick={() => onPick(tab)}
          />
        );
      })}
    </div>
  );
}
