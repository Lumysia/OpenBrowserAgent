import { useEffect, useRef } from "react";
import type { AttachmentTab } from "../../src/shared/types";
import { ActionListItem } from "../../src/ui/components";
import { useMessages } from "../../src/ui/messages";
import { TabFavicon, tabTitle } from "./tab-display";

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
      className="composer-picker-list"
    >
      {tabs.map((tab, index) => {
        return (
          <ActionListItem
            key={tab.id}
            id={`${id}-${index}`}
            data-index={index}
            role="option"
            aria-selected={activeIndex === index}
            className="composer-picker-item"
            icon={<TabFavicon tab={tab} size={18} />}
            title={tabTitle(tab, t)}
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
