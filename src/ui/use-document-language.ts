import { useLayoutEffect } from "react";
import { resolveLanguage } from "../shared/ui-languages";

export function useDocumentLanguage(language: string | undefined) {
  useLayoutEffect(() => {
    document.documentElement.lang = resolveLanguage(language);
  }, [language]);
}
