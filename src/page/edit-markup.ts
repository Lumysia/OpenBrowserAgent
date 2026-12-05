export const SAFE_TAGS = new Set(
  `a abbr address article aside b bdi bdo blockquote br button caption cite code col colgroup data dd del details dfn div dl dt em figcaption figure footer h1 h2 h3 h4 h5 h6 header hr i img input ins kbd label legend li main mark nav ol option p pre q rp rt ruby s samp section select small span strong sub summary sup table tbody td textarea tfoot th thead time tr u ul var wbr`.split(
    " ",
  ),
);
const SAFE_ATTRIBUTES = new Set(
  `alt checked cite class colspan datetime dir disabled for headers height hidden href id lang loading name open placeholder readonly rel reversed role rowspan scope selected span src srcset start style tabindex target title type value width`.split(
    " ",
  ),
);
export const URL_ATTRIBUTES = new Set(["href", "src", "srcset", "cite"]);
const HTML_NAMESPACE = "http://www.w3.org/1999/xhtml";

export function checkTag(tag: string) {
  if (!SAFE_TAGS.has(tag.toLowerCase()))
    throw new Error(
      `<${tag}> is not allowed in edits (no script, frames, embedded objects or custom elements). Use plain HTML such as div, p, span, a, img, table or list elements.`,
    );
}

export function unsafeAttribute(name: string, value: string) {
  const key = name.toLowerCase();
  if (!SAFE_ATTRIBUTES.has(key) && !/^(aria|data)-[a-z0-9-]+$/.test(key))
    return `Attribute ${name} is not allowed in edits (no event handlers or script).`;
  const plain = value.replace(/[\s\u0000-\u001f]/g, "").toLowerCase();
  if (/(java|vb|live)script:/.test(plain))
    return `Attribute ${name} cannot hold a script URL.`;
  if (
    URL_ATTRIBUTES.has(key) &&
    plain.includes("data:") &&
    !/^data:image\//.test(plain)
  )
    return `Attribute ${name} cannot hold a data URL.`;
  return undefined;
}

export function checkAttribute(name: string, value: string) {
  const reason = unsafeAttribute(name, value);
  if (reason) throw new Error(reason);
}

export function sanitizeMarkup(root: DocumentFragment) {
  const removed: string[] = [];
  for (const element of Array.from(root.querySelectorAll("*"))) {
    if (!root.contains(element)) continue;
    if (
      element.namespaceURI !== HTML_NAMESPACE ||
      !SAFE_TAGS.has(element.localName)
    ) {
      removed.push(`<${element.localName}>`);
      element.remove();
      continue;
    }
    for (const { name, value } of Array.from(element.attributes))
      if (unsafeAttribute(name, value)) {
        removed.push(`${name} on <${element.localName}>`);
        element.removeAttribute(name);
      }
  }
  return removed;
}
