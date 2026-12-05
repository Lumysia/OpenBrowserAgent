import { extensionForType, extensionOf } from "../../shared/mime";
import { cutText, utf8Length } from "../../shared/text-limit";

const SEGMENT_MAX_CHARS = 120;
const SEGMENT_MAX_BYTES = 200;
const FALLBACK_NAME = "download";

const UNSAFE_CHARS =
  /[\u0000-\u001f\u007f"*:<>?|\\\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]+/g;
const WINDOWS_DEVICE = /^(con|prn|aux|nul|clock\$|com\d|lpt\d)(\.|$)/i;
const SHELL_EXTENSION = /\.(lnk|local|scf|url)$/i;

export function safeSegment(value: string) {
  let name = value
    .normalize("NFC")
    .replace(UNSAFE_CHARS, "_")
    .replace(/\//g, "_")
    .replace(/\s+/g, " ")
    .replace(/^[\s.]+|[\s.]+$/g, "");
  if (SHELL_EXTENSION.test(name)) name = name.replace(/\.(\w+)$/, "_$1");
  if (WINDOWS_DEVICE.test(name)) name = `_${name}`;
  if (name.length > SEGMENT_MAX_CHARS || utf8Length(name) > SEGMENT_MAX_BYTES) {
    const extension = extensionOf(name);
    const suffix = extension ? `.${extension}` : "";
    const stem = cutText(name.slice(0, name.length - suffix.length), {
      maxChars: SEGMENT_MAX_CHARS - suffix.length,
      maxBytes: SEGMENT_MAX_BYTES - utf8Length(suffix),
    });
    name = `${stem.trimEnd()}${suffix}`;
  }
  return name;
}

export function segmentWithSuffix(base: string, suffix: string) {
  const stem = cutText(safeSegment(base), {
    maxChars: SEGMENT_MAX_CHARS - suffix.length,
    maxBytes: SEGMENT_MAX_BYTES - utf8Length(suffix),
  });
  return safeSegment(`${stem.trimEnd()}${suffix}`);
}

export function safeDownloadPath(filename: string, folder = "") {
  const segments = (value: string) =>
    value
      .trim()
      .replace(/^[a-z]:/i, "")
      .split(/[\\/]+/)
      .filter((segment) => segment.trim() !== "." && segment.trim() !== "..")
      .map(safeSegment)
      .filter(Boolean);
  const names = segments(filename);
  const name = /[\\/]\s*$/.test(filename) ? undefined : names.pop();
  return [...segments(folder), ...names, name || FALLBACK_NAME].join("/");
}

export function withExtension(name: string, type: string) {
  if (extensionOf(name)) return name;
  const extension = extensionForType(type);
  return extension ? `${name}.${extension}` : name;
}

export function nameFromUrl(url: string) {
  try {
    const { pathname, protocol } = new URL(url);
    if (!/^(https?|ftp):$/.test(protocol)) return "";
    const last = pathname.split("/").filter(Boolean).pop() || "";
    return safeSegment(decodeURIComponent(last));
  } catch {
    return "";
  }
}

export function baseName(path: string) {
  return path.split(/[\\/]/).pop() || "";
}
