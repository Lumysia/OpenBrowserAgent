import { ALL_MESSAGES, type Messages } from "../shared/i18n";
import { formatMessage } from "../shared/text";

export function storedErrorReason<T>(
  value: T | string,
  lead: (t: Messages) => string,
) {
  if (typeof value !== "string") return value;
  for (const t of ALL_MESSAGES) {
    const text = lead(t);
    if (value === text) return "";
    const prefix = formatMessage(t.common.errorDetail, {
      message: text,
      detail: "",
    });
    if (value.startsWith(prefix)) return value.slice(prefix.length);
  }
  return value;
}
