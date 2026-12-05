import type { Messages } from "./i18n";
import { BUILTIN_SKILL_NAME } from "./builtin-skill-names";
import { languageName } from "./language-name";
import {
  SIDE_PANEL_TASK,
  type SidePanelHandoff,
  type SidePanelHandoffRequest,
} from "./side-panel-handoff";

type SkillHandoff = Extract<
  SidePanelHandoffRequest,
  { task: typeof SIDE_PANEL_TASK.skill }
>;

type SidePanelRequest = { content: string; instruction: string };

const TITLE_CHARS = 200;

export function isSearchRequest(
  handoff: SidePanelHandoff,
): handoff is SidePanelHandoff & { task: typeof SIDE_PANEL_TASK.searchWeb } {
  return handoff.task === SIDE_PANEL_TASK.searchWeb;
}

export function isSkillRequest(
  handoff: SidePanelHandoff,
): handoff is SidePanelHandoff & SkillHandoff {
  return handoff.task === SIDE_PANEL_TASK.skill;
}

export function searchRequest(
  handoff: SidePanelHandoff & { task: typeof SIDE_PANEL_TASK.searchWeb },
  t: Messages,
  replyLanguage: string,
  attached: boolean,
): SidePanelRequest {
  const reply = `Reply in ${languageName(replyLanguage)}.`;
  const page = pageReference(handoff, attached);
  return handoff.text?.trim()
    ? {
        content: t.contextMenu.searchSelectionRequest,
        instruction: `Search the web about the selected text in the message context, which the user selected on ${page}. Use the page only to understand what the text refers to. Answer with what you found, citing your sources. ${reply}`,
      }
    : {
        content: t.contextMenu.items.searchPage,
        instruction: `Search the web for information related to ${page}. Read the page first to learn its topic, then search for what the page does not give: background, how other sources cover it, recent developments and differing views. Answer with a short overview of what you found, citing your sources. ${reply}`,
      };
}

export function skillRequest(
  handoff: SidePanelHandoff & SkillHandoff,
  t: Messages,
  replyLanguage: string,
  attached: boolean,
  skill: { name: string; title: string },
): SidePanelRequest {
  const reply = `Reply in ${languageName(replyLanguage)}.`;
  const page = pageReference(handoff, attached);
  const menu = t.contextMenu.items;
  const summarize = skill.name === BUILTIN_SKILL_NAME.summarize;
  const use = `Use the "${skill.name}" skill`;
  if (handoff.linkUrl)
    return {
      content: `${summarize ? menu.summarizeLink : skill.title}\n\n${handoff.linkUrl}`,
      instruction: `${use} on the linked page at ${handoff.linkUrl}, a link the user found on ${page}. Read it with its URL; open a tab only if reading gets too little text. ${reply}`,
    };
  if (handoff.text !== undefined)
    return {
      content: summarize ? menu.summarizeSelection : skill.title,
      instruction: `${use} on the selected text in the message context, which the user selected on ${page}. ${reply}`,
    };
  return {
    content: summarize ? menu.summarizePage : skill.title,
    instruction: `${use} on ${page}. Read the page first. ${reply}`,
  };
}

function pageReference(handoff: SidePanelHandoff, attached: boolean) {
  const title = handoff.pageTitle?.trim().slice(0, TITLE_CHARS);
  const described = [title && `"${title}"`, handoff.pageUrl]
    .filter(Boolean)
    .join(" at ");
  if (attached && handoff.tabId !== undefined)
    return `the page the user is viewing (tab ${handoff.tabId}${described ? `: ${described}` : ""})`;
  return described
    ? `the page the user is viewing (${described}; the extension cannot read this tab, so use its URL if you need its content)`
    : "the page the user is viewing";
}
