import { useEffect, useState, type KeyboardEvent } from "react";

export function usePickerKeys<T>({
  triggered,
  matches,
  dismissKey,
  resetKey,
  onPick,
}: {
  triggered: boolean;
  matches: T[];
  dismissKey: string;
  resetKey: unknown;
  onPick: (item: T) => void;
}) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [dismissed, setDismissed] = useState<string>();
  const open = triggered && dismissed !== dismissKey;
  const active = Math.min(activeIndex, Math.max(matches.length - 1, 0));

  useEffect(() => setActiveIndex(0), [resetKey]);

  function pick(item: T) {
    setDismissed(undefined);
    onPick(item);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (!open || event.nativeEvent.isComposing) return false;
    const move = (step: number) => {
      event.preventDefault();
      if (matches.length)
        setActiveIndex((active + step + matches.length) % matches.length);
      return true;
    };
    if (event.key === "ArrowDown") return move(1);
    if (event.key === "ArrowUp") return move(-1);
    if (event.key === "Escape") {
      event.preventDefault();
      setDismissed(dismissKey);
      return true;
    }
    if ((event.key === "Enter" && !event.shiftKey) || event.key === "Tab") {
      if (!matches[active]) return false;
      event.preventDefault();
      pick(matches[active]);
      return true;
    }
    return false;
  }

  return {
    open,
    matches,
    activeIndex: active,
    setActiveIndex,
    pick,
    dismiss: () => setDismissed(dismissKey),
    onKeyDown,
  };
}
