import type { PageToastTheme } from "../shared/page-toast";
import { normalizeColorScheme, normalizeTheme } from "../shared/theme/themes";

export function pageToastTheme(
  colorScheme: unknown,
  accent: unknown,
): PageToastTheme {
  return {
    colorScheme: normalizeColorScheme(colorScheme),
    accentColor: normalizeTheme(accent),
  };
}
