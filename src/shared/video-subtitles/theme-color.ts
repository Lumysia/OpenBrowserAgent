import type { ThemeId } from "../theme/themes";
import { themeTokens } from "../theme/tokens";

export function subtitleThemeColor(theme: ThemeId | undefined): string {
  return themeTokens(theme, "dark")["accent-text"];
}
