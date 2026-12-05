import { useCallback, useEffect, useMemo, useState } from "react";
import { getActiveTab, isScriptableUrl } from "../../../src/shared/browser";
import { getBrowserApi } from "../../../src/shared/browser-api";
import { focusTab } from "../../../src/shared/tab-navigation";
import { STORAGE_KEYS } from "../../../src/shared/storage-keys";
import { sessionRecord } from "../../../src/shared/session-record";
import {
  sendTeachMessage,
  TEACH_MESSAGE,
  type TeachSaved,
} from "../../../src/shared/teach/messages";
import { teachSessions } from "../../../src/shared/teach/records";
import { tryRunInstruction } from "../../../src/shared/teach/try-run";
import type { TeachSession } from "../../../src/shared/teach/types";
import { formatMessage } from "../../../src/shared/text";
import { userErrorText } from "../../../src/shared/user-errors";
import type { AttachmentTab, PickedSkill } from "../../../src/shared/types";
import { useMessages, useUiLanguage } from "../../../src/ui/messages";
import type { SendRequest } from "../send-message-plan";
import { toAttachmentTab } from "../sidepanel-context";

type TeachSend = SendRequest & { content: string };

const runTabs = sessionRecord<Record<string, number>>(
  STORAGE_KEYS.runTabs,
  () => ({}),
);

export type TeachStartTarget = {
  tabId: number;
  scriptable: boolean;
  busyTabId?: number;
};

export function useTeach({
  send,
  createChat,
  currentChatId,
  canSend,
  confirmConsent,
  skills,
}: {
  send: (request: TeachSend) => void;
  createChat: () => { id: string };
  currentChatId: string | undefined;
  canSend: boolean;
  confirmConsent: (newChat: boolean) => Promise<boolean>;
  skills: PickedSkill[];
}) {
  const t = useMessages();
  const language = useUiLanguage() ?? "";
  const [sessions, setSessions] = useState<Record<string, TeachSession>>({});
  const [starting, setStarting] = useState<TeachStartTarget>();
  const [pending, setPending] = useState<TeachSend & { chatId: string }>();
  const [error, setError] = useState("");

  useEffect(() => {
    void teachSessions.get().then(setSessions);
    const stopSessions = teachSessions.watch(setSessions);
    return () => {
      stopSessions();
    };
  }, []);

  useEffect(() => {
    if (!pending || pending.chatId !== currentChatId || !canSend) return;
    setPending(undefined);
    const { chatId: _chatId, ...request } = pending;
    send(request);
  }, [canSend, currentChatId, pending, send]);

  const session = useMemo(
    () => Object.values(sessions).sort((a, b) => b.startedAt - a.startedAt)[0],
    [sessions],
  );

  const run = useCallback(
    async (work: () => Promise<unknown>) => {
      setError("");
      try {
        await work();
      } catch (failure) {
        setError(userErrorText(failure, t));
      }
    },
    [t],
  );

  const openStart = useCallback(async () => {
    const tab = await getActiveTab();
    if (tab?.id === undefined) return;
    const open = Object.values(await teachSessions.get())[0];
    setError("");
    setStarting({
      tabId: tab.id,
      scriptable: isScriptableUrl(tab.url),
      ...(open ? { busyTabId: open.tabId } : {}),
    });
  }, []);

  const showRecording = (tabId: number) =>
    run(async () => {
      setStarting(undefined);
      await focusTab(tabId).catch(() => undefined);
    });

  const start = (
    target: TeachStartTarget,
    notes: { purpose: string; varies: string },
  ) =>
    run(async () => {
      await sendTeachMessage({
        type: TEACH_MESSAGE.start,
        tabId: target.tabId,
        ...notes,
      });
      setStarting(undefined);
    });

  const tryNow = (skillId: string, savedName?: string) =>
    run(async () => {
      const name =
        savedName || skills.find((skill) => skill.id === skillId)?.name || "";
      const opened = await sendTeachMessage<{
        tabId: number;
        title: string;
        url: string;
      }>({ type: TEACH_MESSAGE.openTryTab, skillId });
      const tab = await getBrowserApi().tabs.get(opened.tabId);
      const attached = toAttachmentTab(tab);
      const picked = skills.find((skill) => skill.id === skillId) || {
        id: skillId,
        name,
        description: "",
      };
      setPending({
        chatId: createChat().id,
        content: formatMessage(t.teach.tryNow.message, { name }),
        instruction: tryRunInstruction({
          name,
          tabId: opened.tabId,
          replyLanguage: language,
        }),
        tabs: attached ? [attached] : ([] as AttachmentTab[]),
        skills: [picked],
        tryRun: { skillId },
      });
    });

  const save = (
    tabId: number,
    draft: { name: string; description: string; body: string },
    thenTry: boolean,
  ) =>
    run(async () => {
      const saved = await sendTeachMessage<TeachSaved>({
        type: TEACH_MESSAGE.save,
        tabId,
        ...draft,
      });
      if (thenTry) await tryNow(saved.skillId, saved.name);
    });

  const stop = (tabId: number) =>
    run(async () => {
      if (!(await confirmConsent(false))) return;
      await sendTeachMessage({ type: TEACH_MESSAGE.stop, tabId });
    });

  const write = (tabId: number) =>
    run(async () => {
      if (!(await confirmConsent(false))) return;
      await sendTeachMessage({ type: TEACH_MESSAGE.rewrite, tabId });
    });

  const message = (value: Parameters<typeof sendTeachMessage>[0]) =>
    run(() => sendTeachMessage(value));

  const keepExample = async (tabId: number, stepId: string, keep: boolean) => {
    let done = true;
    await run(async () => {
      done = await sendTeachMessage<boolean>({
        type: TEACH_MESSAGE.keepExample,
        tabId,
        stepId,
        keep,
      });
    });
    return done;
  };

  return {
    session,
    starting,
    error,
    openStart,
    cancelStart: () => setStarting(undefined),
    start,
    showRecording,
    stop,
    write,
    message,
    keepExample,
    save,
    tryNow,
  };
}

export type TeachController = ReturnType<typeof useTeach>;
