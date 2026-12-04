import {
  leaveSidePanelHandoff,
  type SidePanelHandoffRequest,
} from "../shared/side-panel-handoff";
import { openSidePanel } from "./action-surface";

export function handOffToSidePanel(
  tab: chrome.tabs.Tab | undefined,
  request: SidePanelHandoffRequest,
) {
  const windowId = tab?.windowId;
  if (!openSidePanel(windowId)) return Promise.resolve();
  return leaveSidePanelHandoff(request, {
    windowId,
    tabId: tab?.id,
    pageTitle: tab?.title,
    pageUrl: tab?.url,
  });
}
