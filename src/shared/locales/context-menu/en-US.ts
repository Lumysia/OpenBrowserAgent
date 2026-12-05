export const contextMenuEnUS = {
  items: {
    ask: "Ask about this page",
    askSelection: 'Ask about "%s"',
    summarizePage: "Summarize this page",
    summarizeSelection: "Summarize the selected text",
    searchPage: "Search the web about this page",
    searchSelection: 'Search the web for "%s"',
    translateSelection: 'Translate "%s"',
    summarizeLink: "Summarize linked page",
    copyMarkdown: "Copy as Markdown",
  },
  searchSelectionRequest: "Search the web about the selected text",
  copied: "Copied as Markdown",
  copyFailed: "Couldn't copy to the clipboard. Click the page and try again.",
  copyUnavailable:
    "Can't copy this page: the browser doesn't let extensions read it.",
  settingsDescription:
    "OpenBrowserAgent actions in the menu that opens when you right-click a page.",
  enable: "Show in the context menu",
  enableDescription:
    "Adds an OpenBrowserAgent submenu when you right-click a page, link, image or selected text.",
  itemsTitle: "Menu items",
  itemsDescription:
    "Actions that open the side panel give the page to your agent. Copy as Markdown works without AI.",
  pinnedDescription:
    "Pinned skills run in the side panel on the page, the selected text or the link you right-click.",
  itemLabels: {
    ask: "Ask about this page or the selected text",
    translateSelection:
      "Translate the selected text (with the smart bar's Translate)",
    searchWeb: "Search the web about this page or the selected text",
    copyMarkdown: "Copy as Markdown",
  },
};

export type ContextMenuLocaleMessages = typeof contextMenuEnUS;
