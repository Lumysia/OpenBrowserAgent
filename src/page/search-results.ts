import { HEADING_SELECTOR } from "../shared/dom-vocabulary";
import { compact } from "../shared/text";
import { clip, isBlock, isHidden, roleOf } from "./dom";

type SearchResult = {
  title: string;
  url: string;
  snippet: string;
  address?: string;
};

const SNIPPET_MAX = 300;
const SNIPPET_MIN = 40;
const LIST_MIN = 3;
const LANDMARKS = new Set([
  "navigation",
  "banner",
  "contentinfo",
  "complementary",
  "search",
  "dialog",
]);
const AD_WORDS = new Set([
  "ad",
  "ads",
  "adv",
  "advert",
  "advertisement",
  "sponsored",
  "promoted",
]);
const SHOWN_HOST = /^(?:https?:\/\/)?([\p{L}\d-]+(?:\.[\p{L}\d-]+)+)/iu;
const URL_LIKE =
  /^(https?:\/\/|www\.)|[›»]|^[\p{L}\d-]+(\.[\p{L}\d-]+)+(\/\S*)?$/iu;

type Title = { text: string; heading: boolean; size: number };
type Candidate = {
  link: HTMLAnchorElement;
  url: string;
  title?: Title;
  address?: string;
};

export function searchResults(limit: number): SearchResult[] {
  const candidates = outboundLinks();
  for (const records of [
    ...resultBlocks(candidates),
    headingBlocks(candidates),
    linkBlocks(candidates),
  ]) {
    const results = readRecords(records, candidates, limit);
    if (results.length) return results.map(withoutOpaqueUrl);
  }
  return [];
}

function withoutOpaqueUrl(result: SearchResult): SearchResult {
  return result.address ? { ...result, url: "" } : result;
}

function readRecords(
  records: Element[],
  candidates: Candidate[],
  limit: number,
) {
  const results: SearchResult[] = [];
  const seen = new Set<string>();
  for (const record of records) {
    const result = readRecord(
      record,
      candidates.filter(({ link }) => record.contains(link)),
    );
    if (!result || seen.has(result.url)) continue;
    seen.add(result.url);
    results.push(result);
    if (results.length >= limit) break;
  }
  return results;
}

function outboundLinks(): Candidate[] {
  const host = siteHost(location.hostname);
  const links: Candidate[] = [];
  for (const link of Array.from(document.querySelectorAll("a[href]"))) {
    if (!(link instanceof HTMLAnchorElement)) continue;
    if (isHidden(link) || inChrome(link)) continue;
    const url = targetUrl(link, host);
    if (url) {
      links.push({ link, url, title: linkTitle(link) });
      continue;
    }
    const address = /^https?:$/.test(link.protocol)
      ? shownAddress(link, host)
      : undefined;
    if (address)
      links.push({ link, url: link.href, title: linkTitle(link), address });
  }
  return links;
}

function shownAddress(link: Element, host: string) {
  const { lines, urls } = textLines(link);
  const text = lines.find(({ line }) => urls.includes(line))?.text;
  const shown = text && SHOWN_HOST.exec(text)?.[1];
  return shown && isOtherSite(shown, host) ? text : undefined;
}

function siteHost(hostname: string) {
  return hostname.replace(/^www\./, "");
}

function isOtherSite(hostname: string, host: string) {
  const target = siteHost(hostname);
  return target !== host && !target.endsWith(`.${host}`);
}

function isOffSite(url: URL, host: string) {
  return /^https?:$/.test(url.protocol) && isOtherSite(url.hostname, host);
}

function targetUrl(link: HTMLAnchorElement, host: string) {
  let url: URL;
  try {
    url = new URL(link.href);
  } catch {
    return "";
  }
  if (isOffSite(url, host)) return url.href;
  return redirectTarget(url, host)?.href || attributeUrl(link, host);
}

function redirectTarget(url: URL, host: string) {
  const values = [...url.searchParams.values(), ...pathValues(url)];
  for (const value of values) {
    const target = embeddedUrl(value);
    if (target && isOffSite(target, host)) return target;
  }
  return undefined;
}

function pathValues(url: URL) {
  return url.pathname.split("/").flatMap((segment) => {
    const value = segment.match(/^[^=]+=(.+)$/)?.[1];
    if (!value) return [];
    try {
      return [decodeURIComponent(value)];
    } catch {
      return [];
    }
  });
}

const ENCODED_PREFIX_MAX = 2;
const ABSOLUTE_URL = /^https?:\/\/\S+$/i;

function embeddedUrl(value: string) {
  const candidates = [value];
  if (/^[\w-]+=*$/.test(value))
    for (let skip = 0; skip <= ENCODED_PREFIX_MAX; skip++)
      candidates.push(decodeBase64Url(value.slice(skip)));
  for (const candidate of candidates)
    if (ABSOLUTE_URL.test(candidate))
      try {
        return new URL(candidate);
      } catch {}
  return undefined;
}

function decodeBase64Url(value: string) {
  try {
    return atob(value.replace(/-/g, "+").replace(/_/g, "/"));
  } catch {
    return "";
  }
}

const ATTRIBUTE_URL_DEPTH = 10;
const RESOURCE_ATTRIBUTE = /src|path|img|image|icon|logo|style|css|script/i;

function attributeUrl(link: Element, host: string) {
  let element: Element | null = link;
  for (let level = 0; element && level < ATTRIBUTE_URL_DEPTH; level++) {
    for (const attribute of Array.from(element.attributes)) {
      if (attribute.name === "href" || RESOURCE_ATTRIBUTE.test(attribute.name))
        continue;
      if (!/^https?:\/\/\S+$/.test(attribute.value)) continue;
      try {
        const url = new URL(attribute.value);
        if (isOffSite(url, host)) return url.href;
      } catch {}
    }
    element = element.parentElement;
  }
  return "";
}

function inChrome(element: Element) {
  for (let node: Element | null = element; node; node = node.parentElement)
    if (LANDMARKS.has(roleOf(node)) || node.localName === "form") return true;
  return false;
}

function isSponsored(link: Element, record: Element) {
  for (
    let node: Element | null = link;
    node && record.contains(node);
    node = node.parentElement
  ) {
    const names = [
      node.id,
      node.getAttribute("class") || "",
      ...node.getAttributeNames().filter((name) => name.startsWith("data-")),
    ].join(" ");
    for (const word of names
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .split(/[\s_-]+/))
      if (AD_WORDS.has(word.toLowerCase())) return true;
  }
  return false;
}

function resultBlocks(candidates: Candidate[]) {
  const groups = new Map<string, { depth: number; items: Set<Element> }>();
  for (const { link, title } of candidates) {
    if (!title) continue;
    const chain: Element[] = [];
    for (let node: Element | null = link; node; node = node.parentElement)
      chain.unshift(node);
    for (let depth = 1; depth < chain.length; depth++) {
      const key = `${depth} ${chain[depth - 1].localName} ${chain[depth].localName}`;
      const group = groups.get(key) || { depth, items: new Set<Element>() };
      group.items.add(chain[depth]);
      groups.set(key, group);
    }
  }
  const ranked: { score: number[]; items: Element[] }[] = [];
  for (const group of groups.values()) {
    const items = listed(alike(Array.from(group.items)));
    if (!items.length) continue;
    const described = items.filter(
      (item) => snippetOf(item, "").length >= SNIPPET_MIN,
    ).length;
    ranked.push({ score: [described, items.length, -group.depth], items });
  }
  return ranked
    .sort((a, b) =>
      isGreater(a.score, b.score) ? -1 : isGreater(b.score, a.score) ? 1 : 0,
    )
    .map(({ items }) => items);
}

function linkBlocks(candidates: Candidate[]) {
  return candidates
    .filter(({ title }) => title)
    .map(({ link }) => {
      let block: Element = link;
      while (!isBlock(block) && block.parentElement)
        block = block.parentElement;
      return block.parentElement && block === link
        ? block.parentElement
        : block;
    });
}

function headingBlocks(candidates: Candidate[]) {
  const titled = candidates.filter(({ title }) => title?.heading);
  return titled.map(({ link }) => {
    let block: Element = link;
    while (
      block.parentElement &&
      block.parentElement !== document.body &&
      titled.every(
        (other) =>
          other.link === link || !block.parentElement!.contains(other.link),
      )
    )
      block = block.parentElement;
    return block;
  });
}

function listed(items: Element[]) {
  const counts = new Map<Element | null, number>();
  for (const item of items)
    counts.set(item.parentElement, (counts.get(item.parentElement) || 0) + 1);
  return items.filter((item) => counts.get(item.parentElement)! >= LIST_MIN);
}

function alike(items: Element[]) {
  const counts = new Map<string, number>();
  for (const item of items)
    for (const name of new Set(Array.from(item.classList)))
      counts.set(name, (counts.get(name) || 0) + 1);
  const core = Array.from(counts)
    .filter(([, count]) => count * 2 > items.length)
    .map(([name]) => name);
  return items.filter((item) =>
    core.every((name) => item.classList.contains(name)),
  );
}

function readRecord(
  record: Element,
  links: Candidate[],
): SearchResult | undefined {
  let main:
    | { url: string; title: string; address?: string; score: number[] }
    | undefined;
  for (const { link, url, title, address } of links) {
    if (isSponsored(link, record)) return undefined;
    if (!title) continue;
    const score = [title.heading ? 1 : 0, title.size];
    if (!main || isGreater(score, main.score))
      main = { url, title: title.text, address, score };
  }
  if (!main || isModule(record)) return undefined;
  return {
    title: main.title,
    url: main.url,
    ...(main.address ? { address: main.address } : {}),
    snippet: clip(snippetOf(record, main.title), SNIPPET_MAX),
  };
}

function isModule(record: Element) {
  return Array.from(
    record.querySelectorAll(`${HEADING_SELECTOR}, header`),
  ).some(
    (heading) =>
      !heading.closest("a[href]") &&
      !heading.querySelector("a[href]") &&
      !isHidden(heading),
  );
}

function textLines(link: Element) {
  const blocks = new Set<Element>();
  for (const element of [link, ...Array.from(link.querySelectorAll("*"))]) {
    const own = Array.from(element.childNodes).some(
      (node) => node.nodeType === Node.TEXT_NODE && compact(node.textContent),
    );
    if (own) blocks.add(lineOf(element, link));
  }
  const lines = Array.from(blocks)
    .filter((line) => !isHidden(line))
    .map((line) => ({ line, text: compact((line as HTMLElement).innerText) }));
  const urls = lines
    .filter(({ line, text }) => line.closest("cite") || URL_LIKE.test(text))
    .map(({ line }) => line);
  return { lines, urls };
}

function linkTitle(link: Element): Title | undefined {
  const heading =
    link.closest(HEADING_SELECTOR) || link.querySelector(HEADING_SELECTOR);
  if (heading && !isHidden(heading)) {
    const text = compact(heading.textContent);
    if (text) return { text, heading: true, size: fontSize(heading) };
  }
  const { lines, urls } = textLines(link);
  let best: (Title & { score: number[] }) | undefined;
  for (const { line, text } of lines) {
    if (!text || urls.includes(line)) continue;
    const box = line.parentElement;
    const site = box !== link && urls.some((url) => box?.contains(url));
    const size = fontSize(line);
    const score = [site ? 0 : 1, size, text.length];
    if (!best || isGreater(score, best.score))
      best = { text, heading: false, size, score };
  }
  return best && { text: best.text, heading: false, size: best.size };
}

function isGreater(a: number[], b: number[]) {
  const index = a.findIndex((value, at) => value !== b[at]);
  return index >= 0 && a[index] > b[index];
}

function lineOf(element: Element, link: Element) {
  let node = element;
  while (node !== link && !isBlock(node) && node.parentElement)
    node = node.parentElement;
  return node;
}

function fontSize(element: Element) {
  return parseFloat(getComputedStyle(element).fontSize) || 0;
}

function snippetOf(record: Element, title: string) {
  const parts: string[] = [];
  const walker = document.createTreeWalker(record, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    const parent = node.parentElement;
    const text = compact(node.textContent);
    if (!parent || !text || URL_LIKE.test(text)) continue;
    if (parent.closest("a, button, cite, [role=button], [role=menu]")) continue;
    if (isHidden(parent)) continue;
    parts.push(text);
  }
  return compact(parts.join(" ").replace(title, ""));
}
