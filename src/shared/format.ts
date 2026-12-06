import { BYTES_PER_KIB, BYTES_PER_MIB, MS_PER_SECOND } from "./config";

export function formatNumber(
  language: string,
  value: number,
  options?: Intl.NumberFormatOptions,
) {
  return new Intl.NumberFormat(language, options).format(value);
}

export function formatBytes(
  language: string,
  value: number,
  maxUnit: "kb" | "mb" = "mb",
) {
  if (value < BYTES_PER_KIB)
    return formatNumber(language, value, {
      style: "unit",
      unit: "byte",
      unitDisplay: "long",
    });
  const megabytes = maxUnit === "mb" && value >= BYTES_PER_MIB;
  return formatNumber(
    language,
    value / (megabytes ? BYTES_PER_MIB : BYTES_PER_KIB),
    {
      style: "unit",
      unit: megabytes ? "megabyte" : "kilobyte",
      unitDisplay: "short",
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    },
  );
}

export function formatBytesForModel(value: number) {
  if (value < BYTES_PER_KIB) return `${value} B`;
  if (value < BYTES_PER_MIB) return `${(value / BYTES_PER_KIB).toFixed(1)} KB`;
  return `${(value / BYTES_PER_MIB).toFixed(1)} MB`;
}

export function formatDuration(language: string, milliseconds: number) {
  return milliseconds < MS_PER_SECOND
    ? formatNumber(language, Math.round(milliseconds), {
        style: "unit",
        unit: "millisecond",
        unitDisplay: "short",
      })
    : formatNumber(language, milliseconds / MS_PER_SECOND, {
        style: "unit",
        unit: "second",
        unitDisplay: "short",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
}

export function formatDateTime(
  language: string,
  value: number | Date,
  options: Intl.DateTimeFormatOptions = {
    dateStyle: "medium",
    timeStyle: "short",
  },
) {
  return new Intl.DateTimeFormat(language, options).format(value);
}

export function formatUpcomingTime(
  language: string,
  value: number,
  now = Date.now(),
) {
  const sameDay =
    new Date(value).toDateString() === new Date(now).toDateString();
  return formatDateTime(
    language,
    value,
    sameDay
      ? { timeStyle: "short" }
      : { dateStyle: "medium", timeStyle: "short" },
  );
}

export function trimBlankLines(text: string) {
  return text.replace(/^(?:[^\S\r\n]*\r?\n)+/, "").trimEnd();
}
