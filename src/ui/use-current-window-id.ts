import { useEffect, useState } from "react";
import { getBrowserApi } from "../shared/browser-api";

export function useCurrentWindowId() {
  const [windowId, setWindowId] = useState<number>();
  useEffect(() => {
    getBrowserApi()
      .windows?.getCurrent()
      .then((window) => setWindowId(window.id))
      .catch(console.warn);
  }, []);
  return windowId;
}
