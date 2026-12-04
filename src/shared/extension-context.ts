import { getBrowserApi } from "./browser-api";

export function isExtensionContextValid() {
  try {
    return !!getBrowserApi().runtime?.id;
  } catch {
    return false;
  }
}

export function claimPageScript(name: string, onReplaced: () => void) {
  const type = `oba-page-script:${name}`;
  document.dispatchEvent(new Event(type));
  const listener = () => {
    if (isExtensionContextValid()) return;
    document.removeEventListener(type, listener);
    onReplaced();
  };
  document.addEventListener(type, listener);
}
