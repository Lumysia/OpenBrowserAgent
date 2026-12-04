import { containerOf } from "../page/container";
import { clip, isInteractive, namedFrom, roleOf } from "../page/dom";
import { structuralPath } from "../page/structural-path";
import { HEADING_SELECTOR } from "../shared/dom-vocabulary";
import { editingHost } from "../shared/dom-vocabulary";
import { TEACH_LIMITS, type TeachTarget } from "../shared/teach/types";
import { stableAttribute, urlPattern } from "../shared/teach/urls";
import { compact } from "../shared/text";

const short = (value: string | null | undefined) =>
  clip(compact(value), TEACH_LIMITS.nameChars);

const BUTTON_INPUT_TYPES = new Set(["button", "submit", "reset", "image"]);

export function isFormField(element: Element) {
  if (element instanceof HTMLInputElement)
    return !BUTTON_INPUT_TYPES.has(element.type);
  return (
    element instanceof HTMLSelectElement ||
    element instanceof HTMLTextAreaElement ||
    editingHost(element) === element
  );
}

function labelledField(element: Element) {
  const control = element instanceof HTMLLabelElement ? element.control : null;
  return control && isFormField(control) ? control : undefined;
}

function labelOf(element: Element) {
  const labels = (element as HTMLInputElement).labels;
  return labels
    ? short(
        Array.from(labels)
          .map((label) => label.textContent)
          .join(" "),
      )
    : "";
}

function headingNear(element: Element) {
  for (
    let node: Element | null = element;
    node && node !== document.body;
    node = node.parentElement
  ) {
    for (
      let sibling = node.previousElementSibling;
      sibling;
      sibling = sibling.previousElementSibling
    ) {
      const heading = sibling.matches(HEADING_SELECTOR)
        ? sibling
        : Array.from(sibling.querySelectorAll(HEADING_SELECTOR)).at(-1);
      const text = short(heading?.textContent);
      if (text) return text;
    }
  }
  return "";
}

function inDocument(element: Element) {
  let node = element;
  for (let root = node.getRootNode(); root instanceof ShadowRoot;) {
    node = root.host;
    root = node.getRootNode();
  }
  return node;
}

export function describeElement(element: Element): TeachTarget {
  const role = roleOf(element);
  const named = namedFrom(element, role);
  const link = element.closest("a[href]") as HTMLAnchorElement | null;
  const target: TeachTarget = {
    role,
    name: named.from === "href" ? "" : short(named.name),
    tag: element.localName,
  };
  const label = labelOf(element);
  const placeholder = short(element.getAttribute("placeholder"));
  const nameAttribute = stableAttribute(element.getAttribute("name"));
  const id = stableAttribute(element.id);
  const href = link ? urlPattern(link.href) : "";
  const placed = inDocument(element);
  const container = short(
    containerOf(element) || (placed === element ? "" : containerOf(placed)),
  );
  const heading = headingNear(placed);
  return {
    ...target,
    ...(label ? { label } : {}),
    ...(placeholder ? { placeholder } : {}),
    ...(nameAttribute ? { nameAttribute } : {}),
    ...(id ? { id } : {}),
    ...(href ? { href } : {}),
    ...(container ? { container } : {}),
    ...(heading && heading !== target.name ? { heading } : {}),
    path: structuralPath(placed),
  };
}

export function clickedElement(path: EventTarget[]) {
  const elements = path.filter(
    (node): node is Element => node instanceof Element,
  );
  for (const element of elements) {
    if (element === document.body || element === document.documentElement)
      break;
    if (isFormField(element) || labelledField(element)) return undefined;
    if (isInteractive(element)) return element;
  }
  const first = elements[0];
  if (!first || first === document.body) return undefined;
  const text = compact((first as HTMLElement).innerText);
  return text && text.length <= TEACH_LIMITS.nameChars ? first : undefined;
}

export function inputTypeOf(element: Element) {
  if (element instanceof HTMLInputElement) return element.type;
  if (editingHost(element) === element) return "rich-text";
  return element.localName;
}
