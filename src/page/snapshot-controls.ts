import { compact } from "../shared/text";
import { clip, namedFrom } from "./dom";
import { nameSourceNote } from "./guessed-name";
import { refFor } from "./refs";
import { shownFieldValue } from "./secret-field";

export type SnapshotOptions = {
  mode: "viewport" | "page" | "all";
  itemCap?: number;
  urls?: boolean;
  maxChars?: number;
  textMax?: number;
};

const NAME_MAX = 100;
const VALUE_MAX = 80;
const SELECT_OPTIONS_SHOWN = 8;
const TEXT_FIELD_ROLES = new Set(["textbox", "searchbox", "spinbutton"]);

export function isFileInput(element: Element): element is HTMLInputElement {
  return element instanceof HTMLInputElement && element.type === "file";
}

function fileStates(input: HTMLInputElement) {
  const files = Array.from(input.files || []).map((file) => file.name);
  return [
    input.accept ? `accept=${input.accept}` : "",
    input.multiple ? "multiple" : "",
    files.length ? `files: ${files.join(", ")}` : "no file chosen",
    "(set it with the upload action)",
  ]
    .filter(Boolean)
    .join(" ");
}

export function controlLine(
  element: Element,
  role: string,
  options: SnapshotOptions,
) {
  const shownRole = isFileInput(element) ? "file input" : role;
  const parts = [
    `- ${shownRole}${quotedName(element, role)} [${refFor(element)}]`,
  ];
  const states = controlStates(element, role, options);
  if (states) parts.push(states);
  return parts.join(" ");
}

export function quotedName(element: Element, role: string) {
  const named = namedFrom(element, role);
  return named.name
    ? ` "${clip(named.name, NAME_MAX)}"${nameSourceNote(named)}`
    : "";
}

export function controlStates(
  element: Element,
  role: string,
  options: SnapshotOptions,
) {
  const states: string[] = [];
  const attr = (name: string) => element.getAttribute(name);
  if (element instanceof HTMLSelectElement) {
    const selected = Array.from(element.selectedOptions)
      .map((option) => compact(option.text))
      .join(", ");
    states.push(
      `value="${clip(shownFieldValue(element, selected), VALUE_MAX)}"`,
    );
    const all = Array.from(element.options).map((option) =>
      compact(option.text),
    );
    const shown =
      options.mode === "all" ? all : all.slice(0, SELECT_OPTIONS_SHOWN);
    states.push(
      `options(${all.length}): ${shown.join(", ")}${shown.length < all.length ? ", …" : ""}`,
    );
  } else if (
    element instanceof HTMLInputElement ||
    element instanceof HTMLTextAreaElement
  ) {
    const type = element instanceof HTMLInputElement ? element.type : "text";
    if (isFileInput(element)) states.push(fileStates(element));
    else if (type === "checkbox" || type === "radio")
      states.push(
        (element as unknown as HTMLInputElement).checked
          ? "checked"
          : "unchecked",
      );
    else if (!["button", "submit", "reset", "image", "file"].includes(type))
      states.push(
        `value="${clip(shownFieldValue(element, element.value), VALUE_MAX)}"`,
      );
    if (type !== "text" && type !== "textarea" && role === "textbox")
      states.push(`type=${type}`);
  } else if (role === "textbox" && (element as HTMLElement).isContentEditable) {
    states.push(
      `value="${clip(shownFieldValue(element, compact((element as HTMLElement).innerText)), VALUE_MAX)}"`,
    );
  }
  const checked = attr("aria-checked");
  if (checked && !(element instanceof HTMLInputElement))
    states.push(
      checked === "true"
        ? "checked"
        : checked === "mixed"
          ? "mixed"
          : "unchecked",
    );
  if (attr("aria-pressed") === "true") states.push("pressed");
  if (attr("aria-selected") === "true") states.push("selected");
  const expanded = attr("aria-expanded");
  if (expanded) states.push(`expanded=${expanded}`);
  if (
    element instanceof HTMLDetailsElement ||
    element.parentElement instanceof HTMLDetailsElement
  )
    if (element.localName === "summary")
      states.push(
        `expanded=${(element.parentElement as HTMLDetailsElement).open}`,
      );
  if (
    (element as HTMLButtonElement).disabled ||
    attr("aria-disabled") === "true"
  )
    states.push("disabled");
  const field = element as Partial<HTMLInputElement>;
  if (
    (TEXT_FIELD_ROLES.has(role) && field.readOnly === true) ||
    attr("aria-readonly") === "true"
  )
    states.push("readonly");
  if (field.required === true || attr("aria-required") === "true")
    states.push("required");
  if (attr("aria-invalid") === "true") states.push("invalid");
  if (options.urls && element instanceof HTMLAnchorElement && element.href)
    states.push(`→ ${element.href}`);
  return states.join(" ");
}
