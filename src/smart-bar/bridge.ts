import type { SmartBarGenerateAction } from "../shared/smart-bar";
import type {
  SmartBarPageConfig,
  SmartBarShowReason,
} from "../shared/smart-bar-protocol";
import type { SelectionSnapshot } from "./selection";

export type SmartBarUi = {
  host: HTMLElement;
  show(
    snapshot: SelectionSnapshot,
    config: SmartBarPageConfig,
    reason: SmartBarShowReason,
    action?: SmartBarGenerateAction,
  ): void;
  hide(): void;
  dismiss(): void;
  isShown(): boolean;
  selectionChanged(): void;
  frameBlurred(): void;
};

const UI_KEY = "__obaSmartBarUi";
const TRIGGER_KEY = "__obaSmartBarTrigger";

type Globals = { [UI_KEY]?: SmartBarUi; [TRIGGER_KEY]?: true };

export function claimSmartBarTrigger() {
  const globals = globalThis as Globals;
  if (globals[TRIGGER_KEY]) return false;
  globals[TRIGGER_KEY] = true;
  return true;
}

export function getSmartBarUi() {
  return (globalThis as Globals)[UI_KEY];
}

export function setSmartBarUi(ui: SmartBarUi | undefined) {
  (globalThis as Globals)[UI_KEY] = ui;
}

export function isSmartBarEvent(event: Event) {
  const host = getSmartBarUi()?.host;
  return !!host && event.composedPath().includes(host);
}
