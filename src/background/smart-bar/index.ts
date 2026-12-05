import { resolveAgent } from "../../shared/agents";
import { getMessages } from "../../shared/i18n";
import { resolveLanguage } from "../../shared/ui-languages";
import {
  normalizePageTranslateSettings,
  translateIntoLanguage,
} from "../../shared/page-translate/settings";
import { respondWith, type RuntimeReply } from "../../shared/runtime-messages";
import { grantProviderConsent } from "../../shared/provider-consent";
import { ProviderConsentError, userErrorText } from "../../shared/user-errors";
import {
  hideSmartBarOnHost,
  isGenerateAction,
  isSmartBarAllowedOnHost,
  normalizeSmartBarSettings,
  SMART_BAR_TRIGGER,
  SMART_BAR_ACTION,
  smartBarHideSite,
  smartBarItems,
  smartBarSkillName,
  smartBarTextTooLong,
  type SmartBarSettings,
} from "../../shared/smart-bar";
import {
  effectivePins,
  PIN_SURFACE,
  resolvePinnedSkills,
  type PinSurface,
} from "../../shared/pinned-skills";
import { resolveSkillCatalog } from "../../shared/skill-catalog";
import { getSkillBody } from "../../shared/skills";
import {
  SMART_BAR_LABEL_MAX_CHARS,
  SMART_BAR_SKILL_MAX_CHARS,
} from "../../shared/config";
import {
  SMART_BAR_COMMAND,
  SMART_BAR_MESSAGE,
  SMART_BAR_STREAM_PORT,
  type SmartBarAllowProviderRequest,
  type SmartBarOpenSidePanelRequest,
  type SmartBarPageConfig,
  type SmartBarPrepareRequest,
  type SmartBarPrepareResult,
  type SmartBarRunRequest,
  type SmartBarSettingsChangedMessage,
  type SmartBarShowForSelectionMessage,
  type SmartBarSidePanelRequest,
  type SmartBarStreamEvent,
} from "../../shared/smart-bar-protocol";
import { SIDE_PANEL_TASK } from "../../shared/side-panel-handoff";
import { storage } from "../../shared/storage";
import type { Preferences } from "../../shared/types";
import { getBrowserApi } from "../../shared/browser-api";
import { PAGE_SCRIPT } from "../../shared/page-scripts";
import {
  normalizeColorScheme,
  normalizeTheme,
} from "../../shared/theme/themes";
import { resolveModel } from "../model-resolver";
import { QUICK_TASK_PRIORITY, requestQuickText } from "../quick-tasks";
import { handOffToSidePanel } from "../side-panel-handoff";
import { smartBarPrompt, type SmartBarPromptLanguages } from "./prompts";
import { pageHost } from "../../shared/site-hosts";
import {
  injectTrigger,
  injectUi,
  registerSmartBarTrigger,
} from "./registration";

type Sender = chrome.runtime.MessageSender;

export function setupSmartBar() {
  registerSmartBarTrigger();
  let announced: string | undefined;
  storage.preferences.watch((preferences) => {
    const settings = normalizeSmartBarSettings(preferences.smartBar);
    const key = JSON.stringify(settings);
    if (key === announced) return;
    announced = key;
    void announceSettings(settings);
  });

  chrome.commands?.onCommand.addListener((command, tab) => {
    if (command === SMART_BAR_COMMAND && tab?.id) void showForSelection(tab.id);
  });

  chrome.runtime.onConnect.addListener((port) => {
    if (port.name === SMART_BAR_STREAM_PORT) handleStreamPort(port);
  });
}

export function handleSmartBarMessage(
  message: unknown,
  sender: Sender,
  sendResponse: (reply: RuntimeReply) => void,
) {
  const request = (message || {}) as { type?: string };
  switch (request.type) {
    case SMART_BAR_MESSAGE.prepare:
      return respondWith(
        prepare(request as SmartBarPrepareRequest, sender),
        sendResponse,
      );
    case SMART_BAR_MESSAGE.hideOnSite:
      return respondWith(
        updateSettings((settings) => {
          const host = siteHost(sender);
          return host ? hideSmartBarOnHost(settings, host) : settings;
        }),
        sendResponse,
      );
    case SMART_BAR_MESSAGE.turnOff:
      return respondWith(
        updateSettings((settings) => ({ ...settings, enabled: false })),
        sendResponse,
      );
    case SMART_BAR_MESSAGE.openSidePanel:
      return respondWith(
        handOff(request as SmartBarOpenSidePanelRequest, sender),
        sendResponse,
      );
    case SMART_BAR_MESSAGE.allowProvider: {
      const { providerId, host } = request as SmartBarAllowProviderRequest;
      return respondWith(
        grantProviderConsent(String(providerId), String(host)),
        sendResponse,
      );
    }
    default:
      return false;
  }
}

async function readSettings() {
  return normalizeSmartBarSettings((await storage.preferences.get()).smartBar);
}

function updateSettings(
  change: (settings: SmartBarSettings) => SmartBarSettings,
) {
  return storage.preferences.update((preferences) => ({
    ...preferences,
    smartBar: change(normalizeSmartBarSettings(preferences.smartBar)),
  }));
}

function siteHost(sender: Sender) {
  return pageHost(sender.tab?.url);
}

async function announceSettings(settings: SmartBarSettings) {
  const message: SmartBarSettingsChangedMessage = {
    type: SMART_BAR_MESSAGE.settingsChanged,
    onSelection:
      settings.enabled && settings.trigger === SMART_BAR_TRIGGER.selection,
  };
  const api = getBrowserApi();
  const tabs = await api.tabs.query({ url: ["http://*/*", "https://*/*"] });
  await Promise.all(
    tabs.map((tab) =>
      tab.id === undefined
        ? undefined
        : api.tabs.sendMessage(tab.id, message).catch(() => undefined),
    ),
  );
}

async function prepare(
  request: SmartBarPrepareRequest,
  sender: Sender,
): Promise<SmartBarPrepareResult> {
  const [preferences, language, entries] = await Promise.all([
    storage.preferences.get(),
    storage.language.get(),
    skillEntries(),
  ]);
  const settings = normalizeSmartBarSettings(preferences.smartBar);
  const host = siteHost(sender);
  const tabId = sender.tab?.id;
  const menu = request.reason === "menu";
  const messages = getMessages(language);
  const pins = effectivePins(preferences);
  const itemsFor = (editable: boolean) =>
    smartBarItems(
      settings,
      resolvePinnedSkills(
        pins[editable ? PIN_SURFACE.smartBarEdit : PIN_SURFACE.smartBar],
        entries,
        messages,
      ),
      editable,
    );
  const shown = itemsFor(request.editable);
  const items =
    menu && !shown.length ? [{ action: SMART_BAR_ACTION.translate }] : shown;
  const allowed =
    settings.enabled &&
    !!host &&
    isSmartBarAllowedOnHost(settings, host) &&
    [false, true].some((editable) => itemsFor(editable).length);
  const onSelection =
    allowed && settings.trigger === SMART_BAR_TRIGGER.selection;
  if (
    !host ||
    (!allowed && !menu) ||
    !items.length ||
    tabId === undefined ||
    (request.reason === "selection" && !onSelection)
  )
    return { onSelection };
  if (!request.uiLoaded) await injectUi(tabId, sender.frameId ?? 0);
  const languages = promptLanguages(preferences, language);
  const config: SmartBarPageConfig = {
    items,
    hideSite: smartBarHideSite(settings, host),
    messages: messages.smartBar,
    providerConsent: messages.providerConsent,
    language: resolveLanguage(language),
    replyLanguage: languages.reply,
    translateLanguage: languages.translate,
    colorScheme: normalizeColorScheme(preferences.colorScheme),
    accentColor: normalizeTheme(preferences.accentColor),
  };
  return { onSelection, config };
}

async function skillEntries() {
  const [skills, settings] = await Promise.all([
    storage.skills.get(),
    storage.skillSettings.get(),
  ]);
  return resolveSkillCatalog(skills, settings);
}

async function pinnedSkillText(
  request: SmartBarRunRequest,
  preferences: Preferences,
  language: string,
) {
  const name = smartBarSkillName(request.action);
  if (name === undefined) return undefined;
  const surface: PinSurface = request.editable
    ? PIN_SURFACE.smartBarEdit
    : PIN_SURFACE.smartBar;
  const pinned = resolvePinnedSkills(
    effectivePins(preferences)[surface],
    await skillEntries(),
    getMessages(language),
  ).find((item) => item.name === name);
  if (!pinned) throw new Error("Smart bar skill is not pinned");
  return {
    name,
    body: getSkillBody(pinned.skill).trim().slice(0, SMART_BAR_SKILL_MAX_CHARS),
  };
}

function promptLanguages(
  preferences: Preferences,
  language: string,
): SmartBarPromptLanguages {
  return {
    reply: language,
    translate: translateIntoLanguage(
      normalizePageTranslateSettings(preferences.pageTranslate),
      language,
    ),
  };
}

export async function translateSelection(
  tab: chrome.tabs.Tab | undefined,
  frameId: number,
) {
  if (tab?.id === undefined) return;
  const tabId = tab.id;
  const message: SmartBarShowForSelectionMessage = {
    type: SMART_BAR_MESSAGE.showForSelection,
    action: SMART_BAR_ACTION.translate,
  };
  const api = getBrowserApi();
  const send = () =>
    api.tabs.sendMessage(tabId, message, { frameId }).then(
      (reply: unknown) => reply !== undefined,
      () => false,
    );
  if (await send()) return;
  const injected = await api.scripting
    .executeScript({
      target: { tabId, frameIds: [frameId] },
      files: [PAGE_SCRIPT.smartBar],
    })
    .then(
      () => true,
      () => false,
    );
  if (injected) await send();
}

async function showForSelection(tabId: number) {
  if (!(await readSettings()).enabled) return;
  const message = { type: SMART_BAR_MESSAGE.showForSelection };
  const api = getBrowserApi();
  const sent = await api.tabs.sendMessage(tabId, message).then(
    () => true,
    () => false,
  );
  if (!sent && (await injectTrigger(tabId)))
    await api.tabs.sendMessage(tabId, message).catch(() => undefined);
}

function handOff(request: SmartBarOpenSidePanelRequest, sender: Sender) {
  const handoff = sidePanelRequest(request.request);
  if (!handoff) return Promise.reject(new Error("Unknown side panel request"));
  return handOffToSidePanel(sender.tab, handoff);
}

function sidePanelRequest(
  request: SmartBarSidePanelRequest | undefined,
): SmartBarSidePanelRequest | undefined {
  const text = typeof request?.text === "string" ? request.text : "";
  switch (request?.task) {
    case SIDE_PANEL_TASK.ask:
    case SIDE_PANEL_TASK.searchWeb:
      return { task: request.task, text };
    case SIDE_PANEL_TASK.continue:
      return request.result
        ? {
            ...request,
            text,
            result: {
              label: String(request.result.label ?? "").slice(
                0,
                SMART_BAR_LABEL_MAX_CHARS,
              ),
              text: String(request.result.text ?? ""),
            },
          }
        : undefined;
    default:
      return undefined;
  }
}

function handleStreamPort(port: chrome.runtime.Port) {
  const controller = new AbortController();
  const post = (event: SmartBarStreamEvent) => {
    if (!controller.signal.aborted) port.postMessage(event);
  };
  port.onDisconnect.addListener(() => controller.abort());
  port.onMessage.addListener((request: SmartBarRunRequest) => {
    if (request.type !== "run") return;
    runAction(request, controller.signal, post)
      .then(() => post({ type: "done" }))
      .catch(async (error) => {
        const language = await storage.language.get();
        if (controller.signal.aborted) return;
        if (error instanceof ProviderConsentError)
          return post({
            type: "consent",
            providerId: error.providerId,
            host: error.host,
          });
        post({
          type: "error",
          error: userErrorText(error, getMessages(language)),
        });
      });
  });
}

async function runAction(
  request: SmartBarRunRequest,
  signal: AbortSignal,
  post: (event: SmartBarStreamEvent) => void,
) {
  if (!isGenerateAction(String(request.action)))
    throw new Error("Unknown smart bar action");
  if (smartBarTextTooLong(request.text))
    throw new Error("Smart bar text too long");
  const [preferences, agents, language] = await Promise.all([
    storage.preferences.get(),
    storage.agents.get(),
    storage.language.get(),
  ]);
  const settings = normalizeSmartBarSettings(preferences.smartBar);
  const agent = resolveAgent(agents, preferences.selectedAgentId);
  const model = await resolveModel(settings.modelId, agent.modelId);
  let answering = false;
  let thinking = false;
  await requestQuickText(
    model,
    smartBarPrompt(
      request,
      promptLanguages(preferences, language),
      await pinnedSkillText(request, preferences, language),
    ),
    QUICK_TASK_PRIORITY.interactive,
    {
      signal,
      onText: (text) => {
        answering = true;
        post({ type: "delta", text });
      },
      onRestart: () => post({ type: "restart" }),
      onThinking: () => {
        if (answering || thinking) return;
        thinking = true;
        post({ type: "thinking" });
      },
    },
  );
}
