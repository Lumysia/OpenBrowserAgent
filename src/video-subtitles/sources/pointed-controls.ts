export const CONTROLS =
  "button, input, select, textarea, a[href], [role=button], [role=slider], [role=menu], [role=menuitem], [role=tooltip], [role=dialog], [contenteditable]";
export const POINTED_MS = 500;
const LABEL_ATTRIBUTES = ["aria-label", "title", "alt"];
const DATA_LABEL = /^data-.*(title|tooltip|tip|label)/;
const REFERENCES = ["aria-labelledby", "aria-describedby"];
const MIN_LABEL_SHARE = 0.5;

const normalized = (text: string) =>
  text.replace(/\s+/g, " ").trim().toLocaleLowerCase();

export function repeatsLabel(text: string, labels: Iterable<string>) {
  const value = normalized(text);
  if (!/\p{L}/u.test(value)) return false;
  for (const label of labels) {
    const name = normalized(label);
    if (!/\p{L}/u.test(name)) continue;
    const [shorter, longer] =
      name.length < value.length ? [name, value] : [value, name];
    if (
      longer.includes(shorter) &&
      shorter.length >= longer.length * MIN_LABEL_SHARE
    )
      return true;
  }
  return false;
}

function referenced(element: Element) {
  const document = element.ownerDocument;
  return REFERENCES.flatMap((name) =>
    (element.getAttribute(name) ?? "")
      .split(/\s+/)
      .filter(Boolean)
      .flatMap((id) => document.getElementById(id) ?? []),
  );
}

function hasLabel(element: Element) {
  return [...element.attributes].some(
    ({ name, value }) =>
      (LABEL_ATTRIBUTES.includes(name) || DATA_LABEL.test(name)) &&
      /\p{L}/u.test(value),
  );
}

export function controlChain(
  target: Element,
  player: Element,
  video: Element,
): Element[] {
  const chain: Element[] = [];
  for (
    let current: Element | null = target;
    current && current !== player && player.contains(current);
    current = current.parentElement
  ) {
    if (current.contains(video)) break;
    chain.push(current);
    if (current.matches(CONTROLS) || hasLabel(current)) return chain;
  }
  return [];
}

export function labelsOf(chain: Element[]) {
  const labels: string[] = [];
  for (const element of chain) {
    for (const { name, value } of element.attributes)
      if (LABEL_ATTRIBUTES.includes(name) || DATA_LABEL.test(name))
        labels.push(value);
    for (const item of referenced(element)) labels.push(item.textContent ?? "");
  }
  const control = chain[chain.length - 1];
  if (control) labels.push(control.textContent ?? "");
  return labels;
}

export function watchPointedControls(player: Element, video: HTMLVideoElement) {
  let pointed: Element[] = [];
  let focused: Element[] = [];
  let pointedAt = -Infinity;

  const chainOf = (target: EventTarget | null) =>
    target instanceof Element ? controlChain(target, player, video) : [];
  const onPointer = (event: Event) => {
    pointed = chainOf(event.target);
    if (pointed.length) pointedAt = performance.now();
  };
  const onLeave = (event: Event) => {
    if (!(event as PointerEvent).relatedTarget) pointed = [];
  };
  const onFocus = (event: Event) => {
    focused = chainOf(event.target);
    if (focused.length) pointedAt = performance.now();
  };
  const onBlur = () => {
    focused = [];
  };
  const events: Array<[string, (event: Event) => void]> = [
    ["pointerover", onPointer],
    ["pointerout", onLeave],
    ["focusin", onFocus],
    ["focusout", onBlur],
  ];
  for (const [type, listener] of events)
    window.addEventListener(type, listener, { capture: true, passive: true });

  return {
    recentlyPointed() {
      return performance.now() - pointedAt <= POINTED_MS;
    },
    isTooltip(text: string) {
      return [pointed, focused].some(
        (chain) => chain.length > 0 && repeatsLabel(text, labelsOf(chain)),
      );
    },
    dispose() {
      for (const [type, listener] of events)
        window.removeEventListener(type, listener, { capture: true });
    },
  };
}
