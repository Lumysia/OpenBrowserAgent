const OWN_UI_GLOBAL = "__obaOwnUi";

function ownUi() {
  const globals = globalThis as typeof globalThis & {
    [OWN_UI_GLOBAL]?: WeakSet<Element>;
  };
  return (globals[OWN_UI_GLOBAL] ??= new WeakSet());
}

export function markOwnUi(element: Element) {
  ownUi().add(element);
}

export function isOwnUi(element: Element) {
  return ownUi().has(element);
}

export function isOwnUiEvent(event: Event) {
  return event
    .composedPath()
    .some((node) => node instanceof Element && isOwnUi(node));
}
