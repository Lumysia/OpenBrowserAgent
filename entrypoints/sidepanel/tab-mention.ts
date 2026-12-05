import { TAB_MENTION_TITLE_MAX_CHARS } from "../../src/shared/config";
import { isScriptableUrl } from "../../src/shared/browser";
import { cutText } from "../../src/shared/text-limit";
import type { AttachmentTab } from "../../src/shared/types";

export type TabMentionTrigger = {
  start: number;
  end: number;
  query: string;
};

const BEFORE_MENTION =
  /(?:^|[\s\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{P}])@([^\s@]*)$/u;

export function tabMentionTrigger(
  text: string,
  caret: number,
): TabMentionTrigger | undefined {
  const before = text.slice(0, caret);
  const match = BEFORE_MENTION.exec(before);
  if (!match) return undefined;
  const after = /^[^\s@]*/.exec(text.slice(caret))?.[0] ?? "";
  return {
    start: before.length - match[1].length - 1,
    end: caret + after.length,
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

export function tabMentionText(title: string) {
  const name = cutText(title.replace(/\s+/g, " ").trim(), {
    maxChars: TAB_MENTION_TITLE_MAX_CHARS,
  }).trim();
  return `@${name} `;
}

export function insertTabMention(
  text: string,
  trigger: TabMentionTrigger,
  title: string,
) {
  const mention = tabMentionText(title);
  const rest = text.slice(trigger.end).replace(/^[ \t]/, "");
  return {
    text: `${text.slice(0, trigger.start)}${mention}${rest}`,
    caret: trigger.start + mention.length,
  };
}
