import type { SmartBarGenerateAction } from "../shared/smart-bar";
import {
  SMART_BAR_MESSAGE,
  type SmartBarPrepareRequest,
  type SmartBarPrepareResult,
  type SmartBarSettingsChangedMessage,
  type SmartBarShowForSelectionMessage,
  type SmartBarShowReason,
} from "../shared/smart-bar-protocol";
import { getBrowserApi } from "../shared/browser-api";
import type { RuntimeReply } from "../shared/runtime-messages";
import { claimSmartBarTrigger, getSmartBarUi, isSmartBarEvent } from "./bridge";
import {
  isEditableSnapshot,
  readSelection,
  type SelectionSnapshot,
} from "./selection";

export function installSmartBarTrigger() {
  if (!claimSmartBarTrigger()) return;

  const listen = <K extends keyof WindowEventMap>(
    target: Document | Window,
    type: K,
    handler: (event: WindowEventMap[K]) => void,
    capture = true,
  ) =>
    target.addEventListener(
      type,
      (event: Event) => {
        if (event.isTrusted) handler(event as WindowEventMap[K]);
      },
      { capture },
    );

  let generation = 0;
  let onSelection: boolean | undefined;
  let usingBar = false;

  const show = async (
    snapshot: SelectionSnapshot,
    reason: SmartBarShowReason,
    action?: SmartBarGenerateAction,
  ) => {
    const current = ++generation;
    const request: SmartBarPrepareRequest = {
      type: SMART_BAR_MESSAGE.prepare,
      reason,
      uiLoaded: !!getSmartBarUi(),
      editable: isEditableSnapshot(snapshot),
    };
    const response = (await Promise.resolve()
      .then(() => getBrowserApi().runtime.sendMessage(request))
      .catch(() => undefined)) as
      RuntimeReply<SmartBarPrepareResult> | undefined;
    if (!response?.ok || !response.value) return;
    onSelection = response.value.onSelection;
    const { config } = response.value;
    if (!config || current !== generation) return;
    usingBar = false;
    getSmartBarUi()?.show(snapshot, config, reason, action);
  };

  listen(document, "mousedown", (event) => {
    usingBar = isSmartBarEvent(event);
    if (usingBar) return;
    generation++;
    getSmartBarUi()?.hide();
  });

  listen(document, "mouseup", (event) => {
    if (event.button !== 0 || onSelection === false || isSmartBarEvent(event))
      return;
    const point = { x: event.clientX, y: event.clientY };
    const current = ++generation;
    requestAnimationFrame(() => {
      if (current !== generation) return;
      const snapshot = readSelection(event.target, point);
      if (snapshot) void show(snapshot, "selection");
    });
  });

  listen(window, "keydown", (event) => {
    const ui = getSmartBarUi();
    if (event.key !== "Escape" || event.isComposing || !ui?.isShown()) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    ui.dismiss();
  });

  listen(document, "keydown", (event) => {
    if (!isSmartBarEvent(event)) usingBar = false;
  });

  listen(document, "selectionchange", () => {
    if (!usingBar) getSmartBarUi()?.selectionChanged();
  });

  listen(window, "pagehide", () => getSmartBarUi()?.hide(), false);
  listen(
    window,
    "pageshow",
    (event) => {
      if (event.persisted) onSelection = undefined;
    },
    false,
  );
  (globalThis as { navigation?: EventTarget }).navigation?.addEventListener(
    "navigatesuccess",
    (event) => {
      if (event.isTrusted) getSmartBarUi()?.hide();
    },
  );

  listen(window, "blur", () => getSmartBarUi()?.frameBlurred(), false);

  getBrowserApi().runtime.onMessage.addListener(
    (
      message: { type?: string } & Partial<SmartBarSettingsChangedMessage> &
        Partial<SmartBarShowForSelectionMessage>,
      _sender: unknown,
      sendResponse: (reply: { ok: boolean }) => void,
    ) => {
      if (message?.type === SMART_BAR_MESSAGE.settingsChanged) {
        onSelection = message.onSelection ? undefined : false;
        return;
      }
      if (message?.type !== SMART_BAR_MESSAGE.showForSelection) return;
      const snapshot = () => readSelection(null, undefined);
      if (message.action) {
        const selection = snapshot();
        if (selection) void show(selection, "menu", message.action);
        sendResponse({ ok: !!selection });
        return;
      }
      if (!document.hasFocus()) return;
      const selection = snapshot();
      if (selection) void show(selection, "shortcut");
    },
  );
}
