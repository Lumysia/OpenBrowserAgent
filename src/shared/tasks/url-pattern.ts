const SCHEME = /^([a-z][a-z0-9+.-]*):\/\//i;
const WEB_SCHEMES = ["http", "https"];
const ANY_SUBDOMAIN = "*.";
const DEFAULT_PORTS: Record<string, string> = { http: "80", https: "443" };

export type UrlPattern = {
  scheme?: string;
  host: string;
  port: string;
  path: string;
};

function globSource(text: string, any: string) {
  return text
    .split("*")
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
    .join(any);
}

export function parseUrlPattern(pattern: string): UrlPattern | undefined {
  let rest = pattern.trim();
  const scheme = SCHEME.exec(rest)?.[1]?.toLowerCase();
  if (scheme) rest = rest.slice(scheme.length + 3);
  const slash = rest.search(/[/?#]/);
  const authority = slash < 0 ? rest : rest.slice(0, slash);
  const path = slash < 0 ? "" : rest.slice(slash);
  const portMatch = /:(\d{1,5})$/.exec(authority);
  const host = (
    portMatch ? authority.slice(0, portMatch.index) : authority
  ).toLowerCase();
  if (!host || /[\s@:/]/.test(host)) return undefined;
  const labels = host.startsWith(ANY_SUBDOMAIN)
    ? host.slice(ANY_SUBDOMAIN.length)
    : host;
  if (!labels || labels.split(".").some((label) => !label)) return undefined;
  return {
    ...(scheme ? { scheme } : {}),
    host,
    port: portMatch?.[1] ?? "",
    path,
  };
}

function hostMatches(pattern: string, hostname: string) {
  const host = hostname.toLowerCase();
  const label = "[^.]*";
  if (pattern.startsWith(ANY_SUBDOMAIN)) {
    const base = globSource(pattern.slice(ANY_SUBDOMAIN.length), label);
    return new RegExp(`^(?:.+\\.)?${base}$`).test(host);
  }
  return new RegExp(`^${globSource(pattern, label)}$`).test(host);
}

export function urlMatches(pattern: string, url: string) {
  const wanted = parseUrlPattern(pattern);
  if (!wanted) return false;
  let target: URL;
  try {
    target = new URL(url);
  } catch {
    return false;
  }
  const scheme = target.protocol.slice(0, -1);
  if (wanted.scheme ? wanted.scheme !== scheme : !WEB_SCHEMES.includes(scheme))
    return false;
  if (!hostMatches(wanted.host, target.hostname)) return false;
  const port = wanted.port === DEFAULT_PORTS[scheme] ? "" : wanted.port;
  if (port !== target.port) return false;
  if (!wanted.path) return true;
  return new RegExp(`^${globSource(wanted.path, ".*")}`).test(
    target.pathname + target.search + target.hash,
  );
}
