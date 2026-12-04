export function cleanUrl(value: string | undefined) {
  if (!value) return "";
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return "";
  }
  if (!/^https?:$/.test(url.protocol)) return "";
  return `${url.origin}${url.pathname}`;
}

export function originOf(value: string | undefined) {
  const clean = cleanUrl(value);
  return clean ? new URL(clean).origin : "";
}

export function hostOf(value: string | undefined) {
  const clean = cleanUrl(value);
  return clean ? new URL(clean).host : "";
}

function isRecordId(part: string) {
  if (!part) return false;
  let decoded = part;
  try {
    decoded = decodeURIComponent(part);
  } catch {}
  return (
    /^\d+$/.test(decoded) ||
    /^[0-9a-f]{8,}$/i.test(decoded.replaceAll("-", "")) ||
    looksGenerated(decoded) ||
    (decoded.length >= 16 && /\d/.test(decoded) && /[a-z]/i.test(decoded))
  );
}

export function urlPattern(value: string | undefined) {
  const clean = cleanUrl(value);
  if (!clean) return "";
  const url = new URL(clean);
  const path = url.pathname
    .split("/")
    .map((part) => (isRecordId(part) ? "*" : part))
    .join("/");
  return `${url.origin}${path}`;
}

function looksGenerated(value: string) {
  if (/[:«»]/.test(value)) return true;
  if (/\d{3,}/.test(value)) return true;
  return value
    .split(/[-_.]/)
    .some(
      (part) =>
        (/^[0-9a-f]{6,}$/i.test(part) && /\d/.test(part)) ||
        (part.length >= 5 &&
          /[a-z]/i.test(part) &&
          (part.match(/\d/g)?.length || 0) >= 2),
    );
}

export function stableAttribute(value: string | null | undefined) {
  const trimmed = value?.trim() || "";
  if (!trimmed || trimmed.length > 60 || looksGenerated(trimmed)) return "";
  return trimmed;
}
