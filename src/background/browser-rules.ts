import { TOOL_NAME, type ToolName } from "../shared/tool-names";

export type BrowserRule = {
  text: string;
  needs?: ToolName;
  sidePanelOnly?: boolean;
};

export const PAGE_RULES: BrowserRule[] = [
  {
    text: "A snapshot ref stays valid while its element exists; take a new snapshot after navigation.",
  },
  {
    sidePanelOnly: true,
    text: "The user keeps using the browser while you work. Without tabId, tools act on your working tab (the tab the message came from, or the last one you opened, navigated or switched to), not the one the user is looking at; pass tabId when you use several tabs.",
  },
];

export const BROWSER_RULES: BrowserRule[] = [
  {
    needs: TOOL_NAME.act,
    text: "Check what act reports: success means the step was dispatched, not that the task is done. If an action changes nothing, don't repeat it; look again or change approach.",
  },
  {
    text: 'Content may appear only after scrolling, a "more" button or pagination; reveal it before concluding it isn\'t there.',
  },
  {
    needs: TOOL_NAME.act,
    text: "Before an irreversible or public action (submit, buy, send, delete), check that the target meets every constraint the user gave; ask when unsure.",
  },
  {
    needs: TOOL_NAME.downloads,
    text: `Save files with ${TOOL_NAME.downloads}, by URL when you have one. Say a file is saved only after it reports completed, and give its path.`,
  },
  {
    text: "read with a URL fetches a page's text without opening a tab or running its scripts. Open a tab to interact, when read gets too little text (JavaScript-only page, login or bot wall), or when the user should see the page. Tabs open in the background; switch to one only when the user wants to see it.",
  },
  {
    text: "Reuse open tabs. When done, keep the tabs you opened that the user will likely look at (a result, a page they asked for, a form waiting for them) and close the ones that were only working steps; linked pages stay reachable from their links. Never close tabs the user opened unless asked.",
  },
];

export function ruleLines(rules: BrowserRule[]) {
  return rules.map((rule) => `\n- ${rule.text}`).join("");
}

export function rulesForTools(rules: BrowserRule[], tools: string[]) {
  return rules.filter(
    (rule) =>
      !rule.sidePanelOnly && (!rule.needs || tools.includes(rule.needs)),
  );
}
