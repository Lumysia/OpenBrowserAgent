import { storage } from "../src/shared/storage";
import { openSetup } from "../src/shared/setup-progress";
import { runStorageMigrations } from "../src/shared/storage-migrations";
import { handleDescribeRunMessage } from "../src/background/run-chat";
import { handleProviderRequestMessage } from "../src/background/provider-requests";
import { handleLocalExecutionBridgeRuntimeMessage } from "../src/background/local-execution-bridge-tools";
import { setupSync } from "../src/background/sync/scheduler";
import { setupAgentTabGroups } from "../src/background/agent-tabs";
import { setupOutsideAgents } from "../src/background/outside-agents/relay";
import { handleOutsideAgentsMessage } from "../src/background/outside-agents/setup";
import {
  handleTaskMessage,
  setupTasks,
} from "../src/background/tasks/scheduler";
import { setupMcpOriginRules } from "../src/shared/mcp-origin-rules";
import { handleChatStreamControlMessage } from "../src/background/stream-sessions";
import { connectStreamPort } from "../src/background/chat-stream-port";
import {
  handleSidePanelCommand,
  openActionSurface,
} from "../src/background/action-surface";
import { setupSetupGate } from "../src/background/setup-gate";
import { setupContextMenu } from "../src/background/context-menu";
import {
  handlePageToolsMessage,
  setupPageTools,
} from "../src/background/page-tools";
import {
  handlePageTranslateMessage,
  setupPageTranslate,
} from "../src/background/page-translate";
import {
  handlePageButtonMessage,
  registerPageButton,
} from "../src/background/page-translate/button";
import {
  handleSmartBarMessage,
  setupSmartBar,
} from "../src/background/smart-bar";
import { handleTeachMessage, setupTeach } from "../src/background/teach";
import {
  handleVideoSubtitlesMessage,
  setupVideoSubtitles,
} from "../src/background/video-subtitles";

export default defineBackground(() => {
  setupSetupGate();

  const actionApi = chrome.action ?? chrome.browserAction;
  actionApi?.onClicked.addListener((tab) => {
    openActionSurface(tab).catch(console.warn);
  });
  chrome.commands?.onCommand.addListener(handleSidePanelCommand);

  setupSmartBar();
  setupPageTools();
  setupContextMenu();
  setupPageTranslate();
  registerPageButton();
  setupVideoSubtitles();
  setupSync();
  setupTasks();
  setupAgentTabGroups();
  setupOutsideAgents();
  setupTeach();
  setupMcpOriginRules();

  chrome.runtime.onInstalled.addListener(({ reason }) => {
    if (reason === "update")
      storage.shouldShowUpdateToast.set(true).catch(console.warn);
    if (reason === "install" || reason === "update")
      runStorageMigrations(reason === "install").catch(console.warn);
    if (reason === "install") openSetup().catch(console.warn);
  });

  chrome.runtime.onMessage.addListener(
    (message, sender, sendResponse) =>
      handleSmartBarMessage(message, sender, sendResponse) ||
      handlePageTranslateMessage(message, sender, sendResponse) ||
      handlePageButtonMessage(message, sender, sendResponse) ||
      handleVideoSubtitlesMessage(message, sender, sendResponse) ||
      handlePageToolsMessage(message, sender, sendResponse) ||
      handleChatStreamControlMessage(message, sendResponse) ||
      handleLocalExecutionBridgeRuntimeMessage(message, sendResponse) ||
      handleOutsideAgentsMessage(message, sendResponse) ||
      handleDescribeRunMessage(message, sendResponse) ||
      handleTaskMessage(message, sendResponse) ||
      handleTeachMessage(message, sender, sendResponse) ||
      handleProviderRequestMessage(message, sender, sendResponse),
  );

  chrome.runtime.onConnect.addListener(connectStreamPort);
});
