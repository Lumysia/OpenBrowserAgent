import { getBrowserApi } from "./browser-api";
import { errorMessage } from "./error-message";
import {
  ProviderConsentError,
  UserError,
  type UserErrorCode,
} from "./user-errors";

export type RuntimeFailure = {
  ok: false;
  error: string;
  code?: UserErrorCode;
  consent?: { providerId: string; host: string };
};

export type RuntimeReply<T = unknown> =
  { ok: true; value?: T } | RuntimeFailure;

export function failureError(failure: RuntimeFailure) {
  return failure.consent
    ? new ProviderConsentError(failure.consent.providerId, failure.consent.host)
    : failure.code
      ? new UserError(failure.code, failure.error)
      : new Error(failure.error);
}

export function failureReply(error: unknown): RuntimeFailure {
  if (error instanceof ProviderConsentError)
    return {
      ok: false,
      error: error.message,
      code: error.code,
      consent: { providerId: error.providerId, host: error.host },
    };
  return error instanceof UserError
    ? { ok: false, error: error.message, code: error.code }
    : { ok: false, error: errorMessage(error) };
}

export function respondWith<T>(
  work: Promise<T>,
  sendResponse: (reply: RuntimeReply<T>) => void,
): true {
  work.then(
    (value) => sendResponse({ ok: true, value }),
    (error) => sendResponse(failureReply(error)),
  );
  return true;
}

export function replyValue<T>(
  reply: RuntimeReply<T> | undefined,
  receiver: string,
): T {
  if (!reply) throw new Error(`${receiver} did not respond.`);
  if (!reply.ok) throw failureError(reply);
  return reply.value as T;
}

export async function sendRuntimeRequest<T>(
  message: unknown,
  receiver: string,
): Promise<T> {
  return replyValue(
    (await getBrowserApi().runtime.sendMessage(message)) as
      RuntimeReply<T> | undefined,
    receiver,
  );
}
