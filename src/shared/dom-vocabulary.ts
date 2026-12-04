export const HEADING_TAGS: ReadonlySet<string> = new Set([
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
]);
export const HEADING_SELECTOR = `${[...HEADING_TAGS].join(", ")}, [role=heading]`;

export const SCRIPTING_TAGS: ReadonlySet<string> = new Set([
  "script",
  "style",
  "noscript",
  "template",
]);
export const PAGE_METADATA_TAGS: ReadonlySet<string> = new Set([
  "link",
  "meta",
]);
export const NON_RENDERED_TAGS: ReadonlySet<string> = new Set([
  ...SCRIPTING_TAGS,
  ...PAGE_METADATA_TAGS,
  "head",
  "title",
  "base",
]);

export const MEDIA_TAGS: ReadonlySet<string> = new Set([
  "img",
  "picture",
  "svg",
  "canvas",
  "video",
  "audio",
  "iframe",
  "frame",
  "object",
  "embed",
]);

export const FORM_FIELD_TAGS: ReadonlySet<string> = new Set([
  "input",
  "select",
  "textarea",
]);
export const FIELD_PART_TAGS: ReadonlySet<string> = new Set([
  "option",
  "optgroup",
  "datalist",
]);
export const VALUE_TAGS: ReadonlySet<string> = new Set([
  "output",
  "meter",
  "progress",
]);

export const CODE_TAGS: ReadonlySet<string> = new Set([
  "pre",
  "code",
  "kbd",
  "samp",
  "tt",
  "var",
]);

export const BLOCK_TAGS: ReadonlySet<string> = new Set([
  "address",
  "article",
  "aside",
  "blockquote",
  "body",
  "caption",
  "center",
  "dd",
  "details",
  "dialog",
  "div",
  "dl",
  "dt",
  "fieldset",
  "figcaption",
  "figure",
  "footer",
  "form",
  ...HEADING_TAGS,
  "header",
  "hgroup",
  "hr",
  "html",
  "li",
  "main",
  "menu",
  "nav",
  "ol",
  "p",
  "pre",
  "section",
  "summary",
  "table",
  "tbody",
  "td",
  "tfoot",
  "th",
  "thead",
  "tr",
  "ul",
]);
export const BLOCK_SELECTOR = [...BLOCK_TAGS].join(",");

export const SECTIONING_SELECTOR = "article, aside, main, nav, section";

export function hasTag(element: Element, tags: ReadonlySet<string>) {
  return tags.has(element.localName);
}

export function editingHost(node: Node | null): HTMLElement | undefined {
  const start = node instanceof Element ? node : node?.parentElement;
  if (!(start instanceof HTMLElement) || !start.isContentEditable)
    return undefined;
  let host = start;
  while (host.parentElement?.isContentEditable) host = host.parentElement;
  return host;
}
