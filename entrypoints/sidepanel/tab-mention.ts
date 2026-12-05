import { TAB_MENTION_TITLE_MAX_CHARS } from "../../src/shared/config";
import { isScriptableUrl } from "../../src/shared/browser";
import type { AttachmentTab } from "../../src/shared/types";

export type TabMentionTrigger = {
  start: number;
  end: number;
  query: string;
};

export function tabMentionTrigger(
  text: string,
  caret: number,
): TabMentionTrigger | undefined {
  const before = text.slice(0, caret);
  const match = /(?:^|\s)@([^\s@]*)$/.exec(before);
  if (!match) return undefined;
  return {
    start: before.length - match[1].length - 1,
    end: caret,
    query: match[1],
  };
}

export function mentionableTabs(tabs: AttachmentTab[], query: string) {
  const wanted = query.toLowerCase();
  return tabs.filter(
    (tab) =>
      isScriptableUrl(tab.url) &&
      !/^about:/i.test(tab.url || "") &&
      (!wanted ||
        `${tab.title || ""} ${tab.url || ""}`.toLowerCase().includes(wanted)),
  );
}

export function tabMentionText(tab: AttachmentTab) {
  const title = (tab.title || tab.url || `${tab.id}`)
    .replace(/\s+/g, " ")
    .trim();
  return `@${title.slice(0, TAB_MENTION_TITLE_MAX_CHARS).trim()} `;
}

export function insertTabMention(
  text: string,
  trigger: TabMentionTrigger,
  tab: AttachmentTab,
) {
  const mention = tabMentionText(tab);
  const rest = text.slice(trigger.end).replace(/^[ \t]/, "");
  return {
    text: `${text.slice(0, trigger.start)}${mention}${rest}`,
    caret: trigger.start + mention.length,
  };
}
