const pad = (value: number, length = 2) =>
  String(Math.trunc(Math.abs(value))).padStart(length, "0");

export function localIsoTime(time: number | Date) {
  const date = new Date(time);
  if (Number.isNaN(date.getTime())) return "";
  const offset = -date.getTimezoneOffset();
  return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(
    date.getSeconds(),
  )}${offset < 0 ? "-" : "+"}${pad(offset / 60)}:${pad(offset % 60)}`;
}

export function localTimeZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}

export function currentTimeNote(now = new Date()) {
  const weekday = now.toLocaleDateString("en-US", { weekday: "long" });
  return `<current_time>${weekday} ${localIsoTime(now)} (${localTimeZone()})</current_time>`;
}
