import { knownValues } from "./values";

export const CONTEXT_MENU_ITEM = {
  ask: "ask",
  summarizePage: "summarizePage",
  translateSelection: "translateSelection",
  translatePage: "translatePage",
  translateSubtitles: "translateSubtitles",
  searchWeb: "searchWeb",
  summarizeLink: "summarizeLink",
  copyMarkdown: "copyMarkdown",
} as const;

export type ContextMenuItem =
  (typeof CONTEXT_MENU_ITEM)[keyof typeof CONTEXT_MENU_ITEM];

export const CONTEXT_MENU_ITEMS = Object.values(CONTEXT_MENU_ITEM);

export type ContextMenuToggleItem =
  | (typeof CONTEXT_MENU_TOGGLE_ITEMS)[number]
  | typeof CONTEXT_MENU_ITEM.translatePage
  | typeof CONTEXT_MENU_ITEM.translateSubtitles;

export const CONTEXT_MENU_TOGGLE_ITEMS = [
  CONTEXT_MENU_ITEM.ask,
  CONTEXT_MENU_ITEM.translateSelection,
  CONTEXT_MENU_ITEM.searchWeb,
  CONTEXT_MENU_ITEM.copyMarkdown,
] as const satisfies readonly ContextMenuItem[];

export type ContextMenuSettings = {
  enabled: boolean;
  disabledItems: ContextMenuItem[];
};

export const DEFAULT_CONTEXT_MENU_SETTINGS: ContextMenuSettings = {
  enabled: true,
  disabledItems: [],
};

export function normalizeContextMenuSettings(
  value: Partial<ContextMenuSettings> | undefined,
): ContextMenuSettings {
  return {
    enabled: value?.enabled !== false,
    disabledItems: knownValues(CONTEXT_MENU_ITEMS, value?.disabledItems),
  };
}

export const CONTEXT_MENU_ID = {
  parent: "oba-menu",
  ask: "oba-ask",
  askSelection: "oba-ask-selection",
  summarizePage: "oba-summarize-page",
  translateSelection: "oba-translate-selection",
  translatePage: "oba-translate-page",
  translateSubtitles: "oba-translate-subtitles",
  searchPage: "oba-search-page",
  searchSelection: "oba-search-selection",
  copyMarkdown: "oba-copy-markdown",
} as const;

export const CONTEXT_MENU_SKILL_PREFIX = "oba-skill:";

export const CONTEXT_MENU_SKILL_SCOPE = {
  page: "page",
  selection: "selection",
  link: "link",
} as const;

export type ContextMenuSkillScope =
  (typeof CONTEXT_MENU_SKILL_SCOPE)[keyof typeof CONTEXT_MENU_SKILL_SCOPE];

export const contextMenuSkillId = (
  scope: ContextMenuSkillScope,
  name: string,
) => `${CONTEXT_MENU_SKILL_PREFIX}${scope}:${name}`;

export function parseContextMenuSkillId(id: unknown) {
  const match =
    typeof id === "string" &&
    id.startsWith(CONTEXT_MENU_SKILL_PREFIX) &&
    id
      .slice(CONTEXT_MENU_SKILL_PREFIX.length)
      .match(/^(page|selection|link):(.+)$/);
  return match
    ? { scope: match[1] as ContextMenuSkillScope, name: match[2] }
    : undefined;
}

export type ContextMenuSkill = {
  name: string;
  titles: { page: string; selection: string; link?: string };
};

type ContextMenuTitles = {
  parent: string;
  ask: string;
  askSelection: string;
  summarizePage: string;
  translateSelection: string;
  translatePage: string;
  translateSubtitles: string;
  searchPage: string;
  searchSelection: string;
  copyMarkdown: string;
};

export type ContextMenuEntry = {
  id: string;
  parentId?: string;
  title: string;
  contexts: string[];
};

const ANYWHERE = ["all"];
const NOT_SELECTION = [
  "page",
  "frame",
  "link",
  "image",
  "video",
  "audio",
  "editable",
];

export function contextMenuEntries(
  settings: ContextMenuSettings,
  titles: ContextMenuTitles,
  {
    tabContext,
    skills = [],
  }: { tabContext: boolean; skills?: ContextMenuSkill[] },
): ContextMenuEntry[] {
  if (!settings.enabled) return [];
  const on = (item: ContextMenuItem) => !settings.disabledItems.includes(item);
  const tab = tabContext ? ["tab"] : [];
  const parentId = CONTEXT_MENU_ID.parent;
  const child = (id: string, title: string, contexts: string[]) => ({
    id,
    parentId,
    title: menuTitle(title),
    contexts,
  });
  const children: ContextMenuEntry[] = [
    ...(on(CONTEXT_MENU_ITEM.ask)
      ? [
          child(CONTEXT_MENU_ID.ask, titles.ask, [...NOT_SELECTION, ...tab]),
          child(CONTEXT_MENU_ID.askSelection, titles.askSelection, [
            "selection",
          ]),
        ]
      : []),
    ...(on(CONTEXT_MENU_ITEM.translateSelection)
      ? [
          child(CONTEXT_MENU_ID.translateSelection, titles.translateSelection, [
            "selection",
          ]),
        ]
      : []),
    ...(on(CONTEXT_MENU_ITEM.translatePage)
      ? [
          child(CONTEXT_MENU_ID.translatePage, titles.translatePage, [
            ...ANYWHERE,
            ...tab,
          ]),
        ]
      : []),
    ...(on(CONTEXT_MENU_ITEM.translateSubtitles)
      ? [
          child(CONTEXT_MENU_ID.translateSubtitles, titles.translateSubtitles, [
            "video",
          ]),
        ]
      : []),
    ...(on(CONTEXT_MENU_ITEM.searchWeb)
      ? [
          child(CONTEXT_MENU_ID.searchPage, titles.searchPage, [
            ...NOT_SELECTION,
            ...tab,
          ]),
          child(CONTEXT_MENU_ID.searchSelection, titles.searchSelection, [
            "selection",
          ]),
        ]
      : []),
    ...(on(CONTEXT_MENU_ITEM.copyMarkdown)
      ? [
          child(CONTEXT_MENU_ID.copyMarkdown, titles.copyMarkdown, [
            ...NOT_SELECTION,
            ...tab,
          ]),
        ]
      : []),
    ...skills.flatMap((skill) => [
      child(
        contextMenuSkillId(CONTEXT_MENU_SKILL_SCOPE.page, skill.name),
        skill.titles.page,
        [...NOT_SELECTION, ...tab],
      ),
      child(
        contextMenuSkillId(CONTEXT_MENU_SKILL_SCOPE.selection, skill.name),
        skill.titles.selection,
        ["selection"],
      ),
      ...(skill.titles.link
        ? [
            child(
              contextMenuSkillId(CONTEXT_MENU_SKILL_SCOPE.link, skill.name),
              skill.titles.link,
              ["link"],
            ),
          ]
        : []),
    ]),
  ];
  if (!children.length) return [];
  return [
    {
      id: parentId,
      title: menuTitle(titles.parent),
      contexts: [...ANYWHERE, ...tab],
    },
    ...children,
  ];
}

export function menuTitle(title: string) {
  return title.replaceAll("&", "&&");
}
