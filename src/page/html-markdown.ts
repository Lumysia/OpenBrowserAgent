import { compact } from "../shared/text";
import { pageMarkdown } from "./markdown";

export type HtmlMarkdown = {
  title: string;
  description: string;
  text: string;
};

export function htmlMarkdown(html: string, url: string): HtmlMarkdown {
  const doc = new DOMParser().parseFromString(html, "text/html");
  const base = doc.querySelector("base[href]") || doc.createElement("base");
  base.setAttribute("href", resolve(base.getAttribute("href") || "", url));
  if (!base.isConnected) doc.head.prepend(base);
  const origin = new URL(url).origin;
  return {
    title: compact(doc.title),
    description: metaDescription(doc),
    text: mainMarkdown(doc, origin),
  };
}

export function metaDescription(doc: Document) {
  const meta = doc.querySelector(
    'meta[name="description" i], meta[property="og:description" i]',
  );
  return compact(meta?.getAttribute("content") || "");
}

export function mainMarkdown(doc: Document, origin: string) {
  const main = doc.querySelector("main, [role=main]");
  return (
    (main && pageMarkdown(main, origin)) ||
    pageMarkdown(doc.body || doc.documentElement, origin)
  );
}

function resolve(href: string, url: string) {
  try {
    return new URL(href, url).href;
  } catch {
    return url;
  }
}
