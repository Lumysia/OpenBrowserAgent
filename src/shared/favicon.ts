import { getBrowserApi } from "./browser-api";

const FAVICON_PERMISSION = "favicon";
const FAVICON_PATH = "/_favicon/";
const FAVICON_SIZE = "32";

export function faviconUrl(pageUrl: string) {
  const api = getBrowserApi();
  const permissions = api.runtime?.getManifest?.().permissions ?? [];
  if (!permissions.includes(FAVICON_PERMISSION) || !/^https?:/i.test(pageUrl))
    return undefined;
  const url = new URL(api.runtime.getURL(FAVICON_PATH));
  url.searchParams.set("pageUrl", pageUrl);
  url.searchParams.set("size", FAVICON_SIZE);
  return url.href;
}

export function siteLetter(pageUrl: string) {
  try {
    const host = new URL(pageUrl).hostname.replace(/^www\./i, "");
    if (/^xn--/i.test(host)) return undefined;
    return /[\p{L}\p{N}]/u.exec(host)?.[0].toUpperCase();
  } catch {
    return undefined;
  }
}

const LETTER_ICON_SIZE = 32;

export function letterIconUrl(letter: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${LETTER_ICON_SIZE} ${LETTER_ICON_SIZE}"><rect width="${LETTER_ICON_SIZE}" height="${LETTER_ICON_SIZE}" rx="7" fill="#8884"/><text x="16" y="22.5" font-family="system-ui,sans-serif" font-size="18" font-weight="600" text-anchor="middle" fill="#888">${letter.replace(/[<>&"]/g, "")}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function siteIconUrl(pageUrl: string) {
  const favicon = faviconUrl(pageUrl);
  if (favicon) return favicon;
  const letter = siteLetter(pageUrl);
  return letter ? letterIconUrl(letter) : undefined;
}
