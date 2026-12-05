import { getBrowserApi } from "../shared/browser-api";
import { sameSite } from "../shared/url-site";
import { TOOL_NAME } from "../shared/tool-names";

const MAX_URLS = 5;
const MAX_DEPTH = 3;

function urlsIn(value: unknown, depth = 0): string[] {
  if (typeof value === "string")
    return /^https?:\/\//i.test(value) ? [value] : [];
  if (depth >= MAX_DEPTH || !value || typeof value !== "object") return [];
  return Object.values(value).flatMap((item) => urlsIn(item, depth + 1));
}

function hostOf(url: string) {
  try {
    return new URL(url).hostname;
  } catch {
    return url;
  }
}

export async function sessionHint(
  input: Record<string, unknown>,
  serverName: string,
) {
  const urls = [...new Set(urlsIn(input))].slice(0, MAX_URLS);
  if (!urls.length) return "";
  const tabs = await getBrowserApi()
    .tabs.query({})
    .catch(() => []);
  const open = urls.filter((url) =>
    tabs.some((tab) => !!tab.url && sameSite(url, tab.url)),
  );
  if (!open.length) return "";
  const hosts = [...new Set(open.map(hostOf))].join(", ");
  return `The browser has ${hosts} open, but this tool runs on ${serverName}'s side and cannot use the browser's sign-in or cookies. To get such a page as the signed-in user, use ${TOOL_NAME.read} with its URL: it fetches with the browser's own cookies.`;
}
