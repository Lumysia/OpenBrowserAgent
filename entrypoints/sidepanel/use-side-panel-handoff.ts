import { useEffect, useRef, useState, type RefObject } from "react";
import { useMessages, useUiLanguage } from "../../src/ui/messages";
import {
  readSidePanelHandoff,
  SIDE_PANEL_HANDOFF_TTL_MS,
  SIDE_PANEL_TASK,
  sidePanelHandoffStorage,
  type SidePanelHandoff,
} from "../../src/shared/side-panel-handoff";
import {
  isSearchRequest,
  isSkillRequest,
  searchRequest,
  skillRequest,
} from "../../src/shared/side-panel-requests";
import { getBrowserApi } from "../../src/shared/browser-api";
import type {
  AttachmentTab,
  Chat,
  PickedSkill,
  SelectedText,
} from "../../src/shared/types";
import { handoffSelectedText } from "./selected-text";
import { continuedChat } from "./side-panel-handoff";
import { toAttachmentTab } from "./sidepanel-context";

type HandoffSend = {
  chatId: string;
  content: string;
  instruction: string;
  tabs: AttachmentTab[];
  selectedTexts: SelectedText[];
  skills?: PickedSkill[];
};

export type HandoffSkill = { skill: PickedSkill; title: string };

export function useSidePanelHandoff({
  ready,
  openChat,
  showTasks,
  checkSkill,
  findSkill,
  importChat,
  createChat,
  attachTab,
  attachSelectedText,
  currentChatId,
  canSend,
  send,
  composerRef,
}: {
  ready: boolean;
  openChat: (chatId: string) => void;
  showTasks: () => void;
  checkSkill: (skillId: string) => void;
  findSkill: (name: string) => HandoffSkill | undefined;
  importChat: (chat: Chat) => void;
  createChat: () => Chat;
  attachTab: (tab: AttachmentTab) => void;
  attachSelectedText: (selection: SelectedText) => void;
  currentChatId: string | undefined;
  canSend: boolean;
  send: (request: Omit<HandoffSend, "chatId">) => void;
  composerRef: RefObject<HTMLTextAreaElement | null>;
}) {
  const t = useMessages();
  const language = useUiLanguage() ?? "";
  const [handoff, setHandoff] = useState<SidePanelHandoff>();
  const [pending, setPending] = useState<HandoffSend>();
  const appliedRef = useRef(new Set<string>());

  useEffect(() => {
    const { area, name, key } = sidePanelHandoffStorage();
    let active = true;
    const take = async () => {
      const value = (await area.get(key))[key];
      if (!active || !value) return;
      const stored = readSidePanelHandoff(value);
      if (!stored || Date.now() - stored.createdAt > SIDE_PANEL_HANDOFF_TTL_MS)
        return area.remove(key);
      if (!(await isForThisPanel(stored))) return;
      await area.remove(key);
      if (active) setHandoff(stored);
    };
    void take();
    const listener = (
      changes: Record<string, chrome.storage.StorageChange>,
      areaName: string,
    ) => {
      if (areaName === name && changes[key]?.newValue) void take();
    };
    const api = getBrowserApi();
    api.storage.onChanged.addListener(listener);
    return () => {
      active = false;
      api.storage.onChanged.removeListener(listener);
    };
  }, []);

  useEffect(() => {
    if (!handoff || !ready || appliedRef.current.has(handoff.id)) return;
    appliedRef.current.add(handoff.id);
    setHandoff(undefined);
    const focusComposer = () =>
      requestAnimationFrame(() => {
        const composer = composerRef.current;
        if (!composer) return;
        composer.focus();
        composer.setSelectionRange(
          composer.value.length,
          composer.value.length,
        );
      });
    if (handoff.task === SIDE_PANEL_TASK.openChat)
      return openChat(handoff.chatId);
    if (handoff.task === SIDE_PANEL_TASK.openTasks) return showTasks();
    if (handoff.task === SIDE_PANEL_TASK.checkSkill)
      return checkSkill(handoff.skillId);
    if (handoff.task === SIDE_PANEL_TASK.continue) {
      importChat(continuedChat(handoff, t));
      focusComposer();
      return;
    }
    void handoffTab(handoff).then((tab) => {
      const selection = handoffSelectedText(handoff, tab);
      if (handoff.task === SIDE_PANEL_TASK.ask) {
        if (tab) attachTab(tab);
        if (selection) attachSelectedText(selection);
        focusComposer();
        return;
      }
      const fresh = (
        request: { content: string; instruction: string },
        tabs: AttachmentTab[],
        skills?: PickedSkill[],
      ) =>
        setPending({
          chatId: createChat().id,
          ...request,
          tabs,
          selectedTexts: selection ? [selection] : [],
          ...(skills ? { skills } : {}),
        });
      if (isSearchRequest(handoff))
        return fresh(
          searchRequest(handoff, t, language, !!tab),
          tab ? [tab] : [],
        );
      if (!isSkillRequest(handoff)) return;
      const found = findSkill(handoff.skill);
      if (!found) {
        if (tab) attachTab(tab);
        if (selection) attachSelectedText(selection);
        focusComposer();
        return;
      }
      const tabs = tab && !handoff.linkUrl ? [tab] : [];
      fresh(
        skillRequest(handoff, t, language, !!tabs.length, {
          name: found.skill.name,
          title: found.title,
        }),
        tabs,
        [found.skill],
      );
    });
  }, [
    attachSelectedText,
    attachTab,
    checkSkill,
    composerRef,
    createChat,
    findSkill,
    handoff,
    importChat,
    language,
    openChat,
    ready,
    showTasks,
    t,
  ]);

  useEffect(() => {
    if (!pending || pending.chatId !== currentChatId || !canSend) return;
    setPending(undefined);
    const { chatId: _chatId, ...request } = pending;
    send(request);
  }, [canSend, currentChatId, pending, send]);
}

async function handoffTab(handoff: SidePanelHandoff) {
  if (handoff.tabId === undefined) return null;
  const tab = await getBrowserApi()
    .tabs.get(handoff.tabId)
    .catch(() => undefined);
  return toAttachmentTab(
    tab ??
      ({
        id: handoff.tabId,
        title: handoff.pageTitle,
        url: handoff.pageUrl,
      } as chrome.tabs.Tab),
  );
}

async function isForThisPanel(handoff: SidePanelHandoff) {
  const api = getBrowserApi() as typeof chrome & { sidebarAction?: object };
  if (await api.tabs.getCurrent()) return !api.sidePanel && !api.sidebarAction;
  return (
    handoff.windowId === undefined ||
    (await api.windows.getCurrent()).id === handoff.windowId
  );
}
