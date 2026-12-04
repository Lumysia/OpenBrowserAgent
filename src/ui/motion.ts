export const DURATION_TOKEN = {
  fast: "--duration-fast",
  remove: "--duration-remove",
} as const;

type DurationToken = (typeof DURATION_TOKEN)[keyof typeof DURATION_TOKEN];

export function cssDurationMs(
  token: DurationToken,
  element: Element = document.documentElement,
) {
  const value = getComputedStyle(element).getPropertyValue(token).trim();
  const amount = parseFloat(value);
  if (!Number.isFinite(amount)) return 0;
  return value.endsWith("ms") ? amount : amount * 1000;
}
