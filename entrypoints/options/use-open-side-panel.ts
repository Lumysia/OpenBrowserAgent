import { useEffect, useState } from "react";

export function useOpenSidePanel() {
  const [windowId, setWindowId] = useState<number>();
  useEffect(() => {
    chrome.windows
      ?.getCurrent()
      .then((window) => setWindowId(window.id))
      .catch(console.warn);
  }, []);
  if (windowId === undefined || !chrome.sidePanel?.open) return undefined;
  return () => chrome.sidePanel.open({ windowId });
}
