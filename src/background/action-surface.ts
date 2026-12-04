import { getBrowserApi } from "../shared/browser-api";
import { SIDE_PANEL_COMMAND } from "../shared/commands";
import { openSetup } from "../shared/setup-progress";
import { openSidePanelIn } from "../shared/side-panel";
import { knownSetupFinished, setupFinished } from "./setup-gate";

type ActionWithPopup = {
  openPopup?: (options?: { windowId?: number }) => Promise<void>;
};

export async function openActionSurface(tab?: chrome.tabs.Tab) {
  if (knownSetupFinished())
    return openSidePanelIn(tab?.windowId, { toggle: true });
  if (!(await setupFinished())) return openSetup();
  const api = getBrowserApi();
  const action = (api.action ?? api.browserAction) as
    ActionWithPopup | undefined;
  if (action?.openPopup) return action.openPopup({ windowId: tab?.windowId });
  return openSidePanelIn(tab?.windowId, { toggle: true });
}

export function openSidePanel(windowId: number | undefined) {
  if (knownSetupFinished() === false) {
    openSetup().catch(console.warn);
    return false;
  }
  openSidePanelIn(windowId).catch((error: unknown) =>
    console.warn("Failed to open the side panel", error),
  );
  return true;
}

export function handleSidePanelCommand(command: string, tab?: chrome.tabs.Tab) {
  if (command === SIDE_PANEL_COMMAND) openSidePanel(tab?.windowId);
}
