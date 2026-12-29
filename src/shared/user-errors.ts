import type { Messages } from "./i18n";
import { formatMessage } from "./text";

export const USER_ERROR_CODE = {
  noModel: "noModel",
  noImageModel: "noImageModel",
  baseUrlRequired: "baseUrlRequired",
  bridgeNotFound: "bridgeNotFound",
  bridgeHostRequired: "bridgeHostRequired",
  bridgeTimeout: "bridgeTimeout",
  syncKeysLocked: "syncKeysLocked",
  signInRequired: "signInRequired",
  teachUnscriptable: "teachUnscriptable",
  tabRecording: "tabRecording",
  teachEmpty: "teachEmpty",
  teachNoInstructions: "teachNoInstructions",
  teachGone: "teachGone",
  teachTryTab: "teachTryTab",
  teachBusy: "teachBusy",
  teachTabBusy: "teachTabBusy",
} as const;

export type UserErrorCode =
  (typeof USER_ERROR_CODE)[keyof typeof USER_ERROR_CODE];

export class UserError extends Error {
  constructor(
    readonly code: UserErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "UserError";
  }
}

export function userErrorText(error: unknown, t: Messages) {
  if (!(error instanceof UserError))
    return (error as Error | undefined)?.message || String(error);
  return t.display.errors[error.code as keyof Messages["display"]["errors"]];
}

export function errorWithDetail(lead: string, error: unknown, t: Messages) {
  const detail =
    error instanceof Error && !(error instanceof UserError)
      ? error.message
      : error == null
        ? ""
        : userErrorText(error, t);
  return detail.trim()
    ? formatMessage(t.common.errorDetail, { message: lead, detail })
    : lead;
}
