import { isOwnUiEvent } from "../shared/page-ui";
import { TEACH_LIMITS, type TeachUnrecorded } from "../shared/teach/types";
import { clickedElement } from "./describe";

type UserActivation = { isActive: boolean };

export function watchUnseen(report: (kind: keyof TeachUnrecorded) => void) {
  let seenAt = Date.now();
  let reportedAt = 0;
  let pressed: { at: number; clicked: boolean } | undefined;
  const frames = new WeakSet<Element>();

  const missed = () => {
    const now = Date.now();
    if (now - reportedAt < TEACH_LIMITS.activationMs) return;
    reportedAt = now;
    report("input");
  };

  const onInput = (event: Event) => {
    if (event.isTrusted) seenAt = Date.now();
  };
  const onPointerDown = (event: Event) => {
    onInput(event);
    if (!event.isTrusted || isOwnUiEvent(event)) return;
    if (!clickedElement(event.composedPath())) return;
    const press = { at: Date.now(), clicked: false };
    pressed = press;
    setTimeout(() => {
      if (pressed === press && !press.clicked) missed();
    }, TEACH_LIMITS.missedClickMs);
  };
  const onClick = (event: Event) => {
    onInput(event);
    if (pressed) pressed.clicked = true;
  };
  const onBlur = () =>
    setTimeout(() => {
      const active = document.activeElement;
      if (!(active instanceof HTMLIFrameElement) || frames.has(active)) return;
      frames.add(active);
      seenAt = Date.now();
      report("frames");
    });

  const activation = (
    navigator as Navigator & { userActivation?: UserActivation }
  ).userActivation;
  let wasActive = !!activation?.isActive;
  let checkedAt = Date.now();
  const timer = setInterval(() => {
    const now = Date.now();
    const active = !!activation?.isActive;
    const started = active && !wasActive;
    const lastCheck = checkedAt;
    wasActive = active;
    checkedAt = now;
    if (!active || document.activeElement instanceof HTMLIFrameElement) return;
    if (
      (started && seenAt < lastCheck) ||
      now - seenAt > TEACH_LIMITS.activationMs
    )
      missed();
  }, TEACH_LIMITS.unseenCheckMs);

  const listeners: [string, EventListener][] = [
    ["pointerdown", onPointerDown],
    ...[
      "mousedown",
      "mouseup",
      "pointerup",
      "keydown",
      "keyup",
      "input",
      "change",
    ].map((type): [string, EventListener] => [type, onInput]),
    ["click", onClick],
  ];
  for (const [type, listener] of listeners)
    addEventListener(type, listener, true);
  addEventListener("blur", onBlur);

  return () => {
    clearInterval(timer);
    for (const [type, listener] of listeners)
      removeEventListener(type, listener, true);
    removeEventListener("blur", onBlur);
  };
}
