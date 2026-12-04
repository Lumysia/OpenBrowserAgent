const WEB_PAGE_MATCHES = ["http://*/*", "https://*/*"];

export type SiteMatchPatterns = {
  matches: string[];
  excludeMatches: string[];
};

export function normalizeHost(value: string) {
  const text = value.trim().toLowerCase();
  if (!text) return undefined;
  let host = text;
  try {
    host = new URL(text.includes("://") ? text : `http://${text}`).hostname;
  } catch {
    return undefined;
  }
  host = host.replace(/^\*\./, "").replace(/\.$/, "");
  return /^[a-z0-9-]+(\.[a-z0-9-]+)*$/.test(host) ? host : undefined;
}

export function normalizeHostList(list: unknown) {
  if (!Array.isArray(list)) return [];
  const hosts = list.map((item) => normalizeHost(String(item)));
  return [...new Set(hosts.filter((host): host is string => !!host))];
}

export function hostMatches(host: string, listed: string) {
  return host === listed || host.endsWith(`.${listed}`);
}

export function hostListed(hosts: string[], host: string) {
  return hosts.some((entry) => hostMatches(host, entry));
}

export function pageHost(url: string | undefined) {
  if (!url) return undefined;
  try {
    const parsed = new URL(url);
    return ["http:", "https:"].includes(parsed.protocol)
      ? parsed.hostname
      : undefined;
  } catch {
    return undefined;
  }
}

export function hostMatchPattern(host: string) {
  return `*://*.${host}/*`;
}

export function webPagesExcept(hosts: string[]): SiteMatchPatterns {
  return {
    matches: WEB_PAGE_MATCHES,
    excludeMatches: hosts.map(hostMatchPattern),
  };
}

export function patternsCover(
  patterns: Partial<SiteMatchPatterns>,
  host: string,
) {
  const covers = (list: string[] = []) =>
    list.some((pattern) => {
      if (WEB_PAGE_MATCHES.includes(pattern)) return true;
      const listed = pattern.match(/^\*:\/\/\*\.(.+)\/\*$/)?.[1];
      return !!listed && hostMatches(host, listed);
    });
  return covers(patterns.matches) && !covers(patterns.excludeMatches);
}
