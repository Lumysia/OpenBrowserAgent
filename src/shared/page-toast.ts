import type { ColorScheme, ThemeId } from "./theme/themes";

export type PageToastTheme = {
  colorScheme: ColorScheme;
  accentColor: ThemeId;
};

export type PageToastOptions = {
  tone: "info" | "error";
  durationMs: number;
};

export const PAGE_TOAST_GLOBAL = "__obaShowPageToast";
