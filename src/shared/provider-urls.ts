import { providerType, type ProviderId } from "./providers";

function normalizeBaseUrl(baseUrl: string) {
  return baseUrl.trim().replace(/\/+$/, "");
}

export function baseUrlKey(baseUrl: string) {
  return normalizeBaseUrl(baseUrl).toLowerCase();
}

export function providerBaseUrl(
  type: ProviderId | undefined,
  baseUrl: string | undefined,
) {
  return normalizeBaseUrl(
    baseUrl?.trim() || providerType(type).defaultBaseUrl || "",
  );
}

export function providerApiBase(
  type: ProviderId | undefined,
  baseUrl: string | undefined,
) {
  const base = providerBaseUrl(type, baseUrl);
  return base ? `${base}${providerType(type).apiPath ?? ""}` : "";
}

export function providerEndpoint(
  type: ProviderId | undefined,
  baseUrl: string | undefined,
) {
  return (
    providerApiBase(type, baseUrl) ||
    normalizeBaseUrl(providerType(type).sdkEndpoint || "")
  );
}

export function providerApiUrl(
  type: ProviderId | undefined,
  baseUrl: string | undefined,
  path: string,
) {
  return `${providerEndpoint(type, baseUrl)}${path}`;
}
