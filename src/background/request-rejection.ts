import type { Api } from "@earendil-works/pi-ai";

type RequestRejection = { status?: number; message: string };

export const FIELD_REJECTION_STATUSES: readonly number[] = [400, 422];

function bodyStatus(message: string) {
  try {
    const code = JSON.parse(message)?.error?.code;
    return typeof code === "number" ? code : undefined;
  } catch {
    return undefined;
  }
}

export function requestRejection(
  api: Api,
  message: string,
  recordedStatus: number | undefined,
): RequestRejection {
  return {
    status:
      api === "google-generative-ai" ? bodyStatus(message) : recordedStatus,
    message,
  };
}

function words(text: string) {
  return text
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

export function rejectsField(
  rejection: RequestRejection,
  fields: ReadonlyArray<string | RegExp>,
  statuses?: readonly number[],
) {
  if (
    statuses &&
    (rejection.status === undefined || !statuses.includes(rejection.status))
  )
    return false;
  const said = new Set(words(rejection.message));
  return fields.some((field) =>
    typeof field === "string"
      ? words(field).every((word) => said.has(word))
      : field.test(rejection.message),
  );
}
