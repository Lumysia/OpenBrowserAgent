import {
  BLOCK_SELECTOR,
  CODE_TAGS,
  FIELD_PART_TAGS,
  FORM_FIELD_TAGS,
  hasTag,
  HEADING_TAGS,
  MEDIA_TAGS,
  PAGE_METADATA_TAGS,
  SCRIPTING_TAGS,
  VALUE_TAGS,
} from "../shared/dom-vocabulary";
import { isLigatureIcon } from "./styles";

export const TRANSLATION_ATTRIBUTE = "data-oba-translation";
export const TRANSLATION_TAG = "oba-translation";

type Trait = "atom" | "inline" | "uncopied" | "decorative";

const TAG_GROUPS: Array<[Iterable<string>, Trait[]]> = [
  [SCRIPTING_TAGS, ["atom", "uncopied"]],
  [["head", "title"], ["atom"]],
  [PAGE_METADATA_TAGS, ["atom", "inline", "uncopied", "decorative"]],
  [MEDIA_TAGS, ["atom", "inline", "uncopied", "decorative"]],
  [["math"], ["atom", "inline"]],
  [FORM_FIELD_TAGS, ["atom", "inline", "uncopied"]],
  [FIELD_PART_TAGS, ["atom"]],
  [VALUE_TAGS, ["inline", "uncopied"]],
  [[...CODE_TAGS].filter((tag) => tag !== "pre"), ["atom", "inline"]],
  [["pre", "hr"], ["atom"]],
  [
    ["br", "wbr"],
    ["atom", "inline"],
  ],
  [
    [
      "a",
      "abbr",
      "b",
      "bdi",
      "bdo",
      "big",
      "cite",
      "data",
      "del",
      "dfn",
      "em",
      "font",
      "i",
      "ins",
      "label",
      "mark",
      "q",
      "ruby",
      "rt",
      "rp",
      "s",
      "small",
      "span",
      "strike",
      "strong",
      "sub",
      "sup",
      "time",
      "u",
    ],
    ["inline"],
  ],
];

const TAG_TRAITS = new Map<string, Set<Trait>>();
for (const [tags, traits] of TAG_GROUPS)
  for (const tag of tags) {
    const known = TAG_TRAITS.get(tag) ?? new Set<Trait>();
    traits.forEach((trait) => known.add(trait));
    TAG_TRAITS.set(tag, known);
  }

const hasTrait = (element: Element, trait: Trait) =>
  !!TAG_TRAITS.get(element.localName)?.has(trait);

const TEXT_BLOCK_TAGS: ReadonlySet<string> = new Set([
  "p",
  ...HEADING_TAGS,
  "li",
  "blockquote",
  "dd",
  "dt",
  "figcaption",
  "caption",
]);

export function isCopiedInTranslation(element: Element) {
  return !hasTrait(element, "uncopied");
}

const PRIVATE_USE = /^[\uE000-\uF8FF\s]+$/u;
const ICON_TAGS: ReadonlySet<string> = new Set(["i", "span"]);

export function isDecorative(element: Element) {
  if (hasTrait(element, "decorative")) return true;
  if (element.getAttribute("aria-hidden") === "true") return true;
  if (!hasTag(element, ICON_TAGS)) return false;
  if (!element.hasChildNodes()) return true;
  const text = (element.textContent || "").trim();
  if (PRIVATE_USE.test(text) && text) return true;
  return /^\p{L}[\p{L}_]*$/u.test(text) && isLigatureIcon(element);
}

function isTime(element: Element) {
  const tag = element.localName;
  return (
    tag === "time" || (tag.includes("-") && element.hasAttribute("datetime"))
  );
}

export function isAtom(element: Element) {
  return (
    hasTrait(element, "atom") ||
    isTime(element) ||
    isNoTranslate(element) ||
    element.namespaceURI !== "http://www.w3.org/1999/xhtml"
  );
}

export function isOwn(node: Node) {
  return (
    node.nodeType === 1 && (node as Element).hasAttribute(TRANSLATION_ATTRIBUTE)
  );
}

function isNoTranslate(element: Element) {
  const editable = element.getAttribute("contenteditable");
  return (
    element.getAttribute("translate") === "no" ||
    element.classList.contains("notranslate") ||
    (editable !== null && editable !== "false") ||
    isHiddenElement(element) ||
    element.getAttribute("role") === "code"
  );
}

export const HIDING_ATTRIBUTES = ["aria-hidden", "hidden"];

export function isHiddenElement(element: Element) {
  return (
    element.getAttribute("aria-hidden") === "true" ||
    element.hasAttribute("hidden")
  );
}

export function isSkipped(element: Element) {
  return isOwn(element) || isAtom(element);
}

export function isInline(element: Element) {
  if (!hasTrait(element, "inline")) return false;
  return !element.querySelector(BLOCK_SELECTOR);
}

export function isTextTag(element: Element) {
  return hasTag(element, TEXT_BLOCK_TAGS);
}

export function isHeading(element: Element) {
  return (
    hasTag(element, HEADING_TAGS) || element.getAttribute("role") === "heading"
  );
}

const PLAIN_WRAPPER_TAGS: ReadonlySet<string> = new Set(["span", "font"]);

export function isPlainWrapper(element: Element) {
  return hasTag(element, PLAIN_WRAPPER_TAGS) && !element.attributes.length;
}
