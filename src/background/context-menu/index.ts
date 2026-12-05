import { PRODUCT_NAME } from "../../shared/config";
import {
  CONTEXT_MENU_ID,
  CONTEXT_MENU_SKILL_SCOPE,
  contextMenuEntries,
  normalizeContextMenuSettings,
  parseContextMenuSkillId,
  type ContextMenuEntry,
  type ContextMenuSkill,
} from "../../shared/context-menu";
import { BUILTIN_SKILL_NAME } from "../../shared/builtin-skill-names";
import {
  effectivePins,
  PIN_SURFACE,
  resolvePinnedSkills,
} from "../../shared/pinned-skills";
import { resolveSkillCatalog } from "../../shared/skill-catalog";
import type { Messages } from "../../shared/i18n";
import { getMessages } from "../../shared/i18n";
import { SIDE_PANEL_TASK } from "../../shared/side-panel-handoff";
import { storage } from "../../shared/storage";
import { getBrowserApi } from "../../shared/browser-api";
import { togglePageTranslation } from "../page-translate";
import { activeTab, tabPageTools } from "../page-tools";
import { onPageToolsChanged } from "../page-tools-events";
import { handOffToSidePanel } from "../side-panel-handoff";
import { translateSelection } from "../smart-bar";
import { toggleVideoSubtitles } from "../video-subtitles";
import { copyPageMarkdown } from "./copy-markdown";

type Menus = typeof chrome.contextMenus & {
  ContextType?: Record<string, string>;
};

export function setupContextMenu() {
  const api = getBrowserApi();
  const menus = api.contextMenus as Menus | undefined;
  if (!menus) return;
  let built: ContextMenuEntry[] | undefined;
  let queue = Promise.resolve();
  const rebuild = (force: boolean) => {
    queue = queue
      .then(async () => {
        const entries = await menuEntries(menus);
        if (!force && built && sameStructure(built, entries)) {
          const before = built;
          built = entries;
          for (const [index, entry] of entries.entries())
            if (JSON.stringify(entry) !== JSON.stringify(before[index]))
              await updateEntry(menus, entry);
          return;
        }
        built = entries;
        await menus.removeAll();
        for (const entry of entries) await createEntry(menus, entry);
      })
      .catch((error) => {
        built = undefined;
        console.warn("Context menu update failed", error);
      });
    return queue;
  };
  const manifest = api.runtime.getManifest() as chrome.runtime.Manifest & {
    background?: { service_worker?: string };
  };
  if (!manifest.background?.service_worker) rebuild(false);
  api.runtime.onInstalled.addListener(() => rebuild(true));
  api.runtime.onStartup.addListener(() => rebuild(true));
  onPageToolsChanged(() => rebuild(false));
  menus.onClicked.addListener(handleClick);
  const shown = menus as Menus & {
    onShown?: { addListener(listener: () => void): void };
    refresh?: () => void;
  };
  shown.onShown?.addListener(() => {
    void rebuild(false).then(() => shown.refresh?.());
  });
}

async function menuEntries(menus: Menus) {
  const [preferences, language, state, skills, skillSettings] =
    await Promise.all([
      storage.preferences.get(),
      storage.language.get(),
      activeTab().then(tabPageTools),
      storage.skills.get(),
      storage.skillSettings.get(),
    ]);
  const messages = getMessages(language);
  const t = messages.contextMenu.items;
  const name = getBrowserApi().i18n?.getMessage?.("extName");
  const types = Object.values(menus.ContextType ?? {});
  return contextMenuEntries(
    normalizeContextMenuSettings(preferences.contextMenu),
    {
      ...t,
      translatePage: state.translated
        ? messages.pageTranslate.menu.showOriginal
        : messages.pageTranslate.menu.translatePage,
      translateSubtitles: state.subtitles
        ? messages.pageTranslate.subtitles.menuHide
        : messages.pageTranslate.subtitles.menu,
      parent: name || PRODUCT_NAME,
    },
    {
      tabContext: types.includes("tab"),
      skills: resolvePinnedSkills(
        effectivePins(preferences)[PIN_SURFACE.contextMenu],
        resolveSkillCatalog(skills, skillSettings),
        messages,
      ).map((skill) => menuSkill(skill, messages)),
    },
  );
}

function menuSkill(
  skill: { name: string; title: string },
  messages: Messages,
): ContextMenuSkill {
  const items = messages.contextMenu.items;
  return skill.name === BUILTIN_SKILL_NAME.summarize
    ? {
        name: skill.name,
        titles: {
          page: items.summarizePage,
          selection: items.summarizeSelection,
          link: items.summarizeLink,
        },
      }
    : {
        name: skill.name,
        titles: { page: skill.title, selection: skill.title },
      };
}

function sameStructure(a: ContextMenuEntry[], b: ContextMenuEntry[]) {
  const shape = (entries: ContextMenuEntry[]) =>
    JSON.stringify(
      entries.map(({ id, parentId, contexts }) => [id, parentId, contexts]),
    );
  return shape(a) === shape(b);
}

function updateEntry(menus: Menus, entry: ContextMenuEntry) {
  return new Promise<void>((resolve) => {
    menus.update(entry.id, { title: entry.title }, () => {
      void getBrowserApi().runtime.lastError;
      resolve();
    });
  });
}

function createEntry(menus: Menus, entry: ContextMenuEntry) {
  return new Promise<void>((resolve, reject) => {
    menus.create(
      {
        id: entry.id,
        parentId: entry.parentId,
        title: entry.title,
        contexts: entry.contexts as [chrome.contextMenus.ContextType],
      },
      () => {
        const error = getBrowserApi().runtime.lastError;
        if (error) reject(new Error(error.message));
        else resolve();
      },
    );
  });
}

function handleClick(
  info: chrome.contextMenus.OnClickData,
  tab?: chrome.tabs.Tab,
) {
  const work = (() => {
    switch (info.menuItemId) {
      case CONTEXT_MENU_ID.ask:
      case CONTEXT_MENU_ID.askSelection:
        return handOffToSidePanel(tab, {
          task: SIDE_PANEL_TASK.ask,
          text: info.selectionText || "",
        });
      case CONTEXT_MENU_ID.translateSelection:
        return translateSelection(tab, info.frameId ?? 0);
      case CONTEXT_MENU_ID.translatePage:
        return togglePageTranslation(tab);
      case CONTEXT_MENU_ID.translateSubtitles:
        return toggleVideoSubtitles(tab, info.frameId ?? 0, info.srcUrl);
      case CONTEXT_MENU_ID.searchPage:
        return handOffToSidePanel(tab, { task: SIDE_PANEL_TASK.searchWeb });
      case CONTEXT_MENU_ID.searchSelection:
        return handOffToSidePanel(tab, {
          task: SIDE_PANEL_TASK.searchWeb,
          text: info.selectionText || "",
        });
      case CONTEXT_MENU_ID.copyMarkdown:
        return copyPageMarkdown(tab);
      default:
        return handOffSkill(tab, info);
    }
  })();
  work?.catch((error) =>
    console.warn("Context menu action failed", info.menuItemId, error),
  );
}

function handOffSkill(
  tab: chrome.tabs.Tab | undefined,
  info: chrome.contextMenus.OnClickData,
) {
  const target = parseContextMenuSkillId(info.menuItemId);
  if (!target) return undefined;
  if (target.scope === CONTEXT_MENU_SKILL_SCOPE.link && !info.linkUrl)
    return undefined;
  return handOffToSidePanel(tab, {
    task: SIDE_PANEL_TASK.skill,
    skill: target.name,
    ...(target.scope === CONTEXT_MENU_SKILL_SCOPE.selection
      ? { text: info.selectionText || "" }
      : {}),
    ...(target.scope === CONTEXT_MENU_SKILL_SCOPE.link
      ? { linkUrl: info.linkUrl }
      : {}),
  });
}
