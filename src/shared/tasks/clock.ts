export const MINUTE_MS = 60_000;
export const DEFAULT_CLOCK_TIME = "09:00";

export function parseClockTime(time: string) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(time.trim());
  if (!match) return undefined;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours < 24 && minutes < 60 ? { hours, minutes } : undefined;
}

export function clockTimeText(time: string) {
  const clock = parseClockTime(time);
  return clock
    ? `${String(clock.hours).padStart(2, "0")}:${String(clock.minutes).padStart(2, "0")}`
    : undefined;
}

export function clockOf(at: number) {
  const date = new Date(at);
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

export function atClock(day: Date, time: string) {
  const clock = parseClockTime(time) ?? { hours: 9, minutes: 0 };
  return new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate(),
    clock.hours,
    clock.minutes,
  ).getTime();
}

export function localDay(at: number, addDays = 0) {
  const date = new Date(at);
  return new Date(
    date.getFullYear(),
    date.getMonth(),
    date.getDate() + addDays,
  );
}

export function daysBetween(from: Date, to: Date) {
  return Math.round(
    (Date.UTC(to.getFullYear(), to.getMonth(), to.getDate()) -
      Date.UTC(from.getFullYear(), from.getMonth(), from.getDate())) /
      86_400_000,
  );
}

export function endOfLocalDay(at: number) {
  return localDay(at, 1).getTime() - 1;
}

const CALENDAR_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function calendarDateText(value: string) {
  const match = CALENDAR_DATE.exec(value.trim());
  if (!match) return undefined;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
    ? match[0]
    : undefined;
}

export function endOfCalendarDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day + 1).getTime() - 1;
}
