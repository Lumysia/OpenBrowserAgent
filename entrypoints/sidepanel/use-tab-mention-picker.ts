import { useEffect } from "react";
import type { AttachmentTab } from "../../src/shared/types";
import {
  mentionableTabs,
  tabMentionTrigger,
  type TabMentionTrigger,
} from "./tab-mention";
import { usePickerKeys } from "./use-picker-keys";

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
  const trigger = tabMentionTrigger(input, caret);
  const matches = trigger ? mentionableTabs(tabs, trigger.query) : [];
  const triggered = !!trigger && (!trigger.query || matches.length > 0);

  const typing = !!trigger;
  useEffect(() => {
    if (typing) loadTabs();
  }, [typing]);

  return usePickerKeys({
    triggered,
    matches,
    dismissKey: trigger ? `${trigger.start}:${input}` : "",
    resetKey: trigger?.query,
    onPick: (tab) => {
      if (trigger) onPick(tab, trigger);
    },
  });
}
