import { useEffect, useState, type KeyboardEvent } from "react";
import type { AttachmentTab } from "../../src/shared/types";
import {
  mentionableTabs,
  tabMentionTrigger,
  type TabMentionTrigger,
} from "./tab-mention";

export function useTabMentionPicker({
  input,
  caret,
  tabs,
  loadTabs,
  onPick,
}: {
  input: string;
  caret: number;
  tabs: AttachmentTab[];
  loadTabs: () => void;
  onPick: (tab: AttachmentTab, trigger: TabMentionTrigger) => void;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [dismissed, setDismissed] = useState<string>();
  const trigger = tabMentionTrigger(input, caret);
  const query = trigger?.query;
  const matches = query === undefined ? [] : mentionableTabs(tabs, query);
  const key = trigger ? `${trigger.start}:${input}` : undefined;
  const open = !!trigger && dismissed !== key;
  const active = Math.min(activeIndex, Math.max(matches.length - 1, 0));
  const triggered = !!trigger;

  useEffect(() => setActiveIndex(0), [query]);
  useEffect(() => {
    if (triggered) loadTabs();
  }, [triggered]);

  function pick(tab: AttachmentTab) {
    if (trigger) onPick(tab, trigger);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (!open || event.nativeEvent.isComposing) return false;
    const move = (step: number) => {
      event.preventDefault();
      if (matches.length)
        setActiveIndex((active + step + matches.length) % matches.length);
      return true;
    };
    if (event.key === "ArrowDown") return move(1);
    if (event.key === "ArrowUp") return move(-1);
    if (event.key === "Escape") {
      event.preventDefault();
      setDismissed(key);
      return true;
    }
    if ((event.key === "Enter" && !event.shiftKey) || event.key === "Tab") {
      if (!matches[active]) return false;
      event.preventDefault();
      pick(matches[active]);
      return true;
    }
    return false;
  }

  return {
    open,
    matches,
    activeIndex: active,
    setActiveIndex,
    pick,
    dismiss: () => setDismissed(key),
    onKeyDown,
  };
}
