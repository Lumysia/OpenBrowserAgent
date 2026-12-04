import type { SyntheticEvent } from "react";

export function onTrusted<E extends SyntheticEvent>(
  handler: (event: E) => void,
) {
  return (event: E) => {
    if (event.nativeEvent.isTrusted) handler(event);
  };
}
