import { useEffect, useState } from "react";
import { resolveOptionsRoute } from "../../src/shared/config";

export function useHashRoute() {
  const [route, setRoute] = useState(() => currentRoute());

  useEffect(() => {
    const onHashChange = () => setRoute(currentRoute());
    addEventListener("hashchange", onHashChange);
    return () => removeEventListener("hashchange", onHashChange);
  }, []);

  return route;
}

function currentRoute() {
  const route = resolveOptionsRoute(location.hash);
  const [path, query] = location.hash.replace(/^#/, "").split("?");
  if (location.hash && path !== route)
    history.replaceState(null, "", `#${route}${query ? `?${query}` : ""}`);
  return route;
}
