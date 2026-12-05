import { compact } from "../shared/text";

const DESCRIPTION_SELECTORS = [
  "meta[name=description]",
  'meta[property="og:description"]',
];

export function metaDescription(document: Document) {
  for (const selector of DESCRIPTION_SELECTORS) {
    const content = compact(
      document.head?.querySelector(selector)?.getAttribute("content") || "",
    );
    if (content) return content;
  }
  return "";
}
