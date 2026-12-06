import type { AssistantMessageEvent } from "@earendil-works/pi-ai";
import { HTTP_STATUS } from "../shared/http-status";
import { providerType } from "../shared/providers";
import {
  failureOfResponse,
  signInFailure,
  type ReplyFailure,
} from "../shared/reply-failure";
import { SignInRequiredError } from "../shared/sign-in/tokens";
import type { ProviderModel } from "./pi-provider";
import type { EndedReply } from "./reply-attempts";

export function failedAfterEnd(
  ended: EndedReply,
  configuration: ProviderModel,
): ReplyFailure | undefined {
  if (ended.ending.type !== "error" || ended.ending.reason !== "error")
    return undefined;
  return failureOfResponse(
    { ...ended, body: ended.errorBody },
    {
      providerId: configuration.providerId,
      signIn: configuration.signIn,
      keyless: providerType(configuration.provider).keyless,
    },
  );
}

export function failedBeforeRequest(
  error: unknown,
  configuration: ProviderModel,
): ReplyFailure | undefined {
  return error instanceof SignInRequiredError
    ? signInFailure(
        configuration.providerId,
        configuration.signIn,
        error.missing,
      )
    : undefined;
}

export function signInUnauthorized(
  event: AssistantMessageEvent,
  started: boolean,
  response: EndedReply["response"],
  configuration: ProviderModel,
) {
  return (
    event.type === "error" &&
    !started &&
    event.reason === "error" &&
    response?.status === HTTP_STATUS.unauthorized &&
    !!configuration.signIn &&
    configuration.providerId
  );
}
