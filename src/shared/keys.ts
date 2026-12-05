const NAMED_KEYS: Record<string, { code: string; keyCode: number }> = {
  Enter: { code: "Enter", keyCode: 13 },
  Escape: { code: "Escape", keyCode: 27 },
  Tab: { code: "Tab", keyCode: 9 },
  " ": { code: "Space", keyCode: 32 },
  Backspace: { code: "Backspace", keyCode: 8 },
  Delete: { code: "Delete", keyCode: 46 },
  Insert: { code: "Insert", keyCode: 45 },
  Home: { code: "Home", keyCode: 36 },
  End: { code: "End", keyCode: 35 },
  PageUp: { code: "PageUp", keyCode: 33 },
  PageDown: { code: "PageDown", keyCode: 34 },
  ArrowLeft: { code: "ArrowLeft", keyCode: 37 },
  ArrowUp: { code: "ArrowUp", keyCode: 38 },
  ArrowRight: { code: "ArrowRight", keyCode: 39 },
  ArrowDown: { code: "ArrowDown", keyCode: 40 },
  Shift: { code: "ShiftLeft", keyCode: 16 },
  Control: { code: "ControlLeft", keyCode: 17 },
  Alt: { code: "AltLeft", keyCode: 18 },
  Meta: { code: "MetaLeft", keyCode: 91 },
};

const FUNCTION_KEY_BASE = 111;

export const KEY_MODIFIER = {
  alt: "alt",
  control: "control",
  meta: "meta",
  shift: "shift",
} as const;

export type KeyModifier = (typeof KEY_MODIFIER)[keyof typeof KEY_MODIFIER];

const MODIFIER_NAMES: Record<string, KeyModifier | "controlOrMeta"> = {
  alt: "alt",
  option: "alt",
  control: "control",
  ctrl: "control",
  meta: "meta",
  cmd: "meta",
  command: "meta",
  shift: "shift",
  controlormeta: "controlOrMeta",
  mod: "controlOrMeta",
};

export const CDP_MODIFIER_BITS: Record<KeyModifier, number> = {
  alt: 1,
  control: 2,
  meta: 4,
  shift: 8,
};

export type KeyChord = {
  key: string;
  code: string;
  keyCode: number;
  modifiers: Set<KeyModifier>;
};

export function isApplePlatform(
  navigatorLike: {
    platform?: string;
    userAgentData?: { platform?: string };
  } = globalThis.navigator,
) {
  const platform =
    navigatorLike?.userAgentData?.platform || navigatorLike?.platform || "";
  return /mac|iphone|ipad/i.test(platform);
}

export function parseKeyChord(
  combo: string,
  apple = isApplePlatform(),
): KeyChord {
  const parts = combo.split("+");
  const named = parts.pop() || "Enter";
  const key = named === "Space" ? " " : named;
  const modifiers = new Set<KeyModifier>();
  for (const part of parts) {
    const modifier = MODIFIER_NAMES[part.trim().toLowerCase()];
    if (modifier === "controlOrMeta") modifiers.add(apple ? "meta" : "control");
    else if (modifier) modifiers.add(modifier);
  }
  return { key, modifiers, ...keyCodes(key) };
}

function keyCodes(key: string) {
  const named = NAMED_KEYS[key];
  if (named) return named;
  const functionKey = /^F([1-9]|1[0-9]|2[0-4])$/.exec(key);
  if (functionKey)
    return { code: key, keyCode: FUNCTION_KEY_BASE + Number(functionKey[1]) };
  if (/^[a-z]$/i.test(key))
    return {
      code: `Key${key.toUpperCase()}`,
      keyCode: key.toUpperCase().charCodeAt(0),
    };
  if (/^[0-9]$/.test(key))
    return { code: `Digit${key}`, keyCode: key.charCodeAt(0) };
  return { code: key, keyCode: 0 };
}
