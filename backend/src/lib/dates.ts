/**
 * Timezone-aware date helpers.
 *
 * Business dates (expiry dates, order dates) are stored as PostgreSQL DATE, which
 * Prisma maps to a UTC midnight Date. "Today" for the pharmacy must be resolved in
 * the configured pharmacy timezone (default Asia/Karachi), not the server timezone.
 */

const partsFormatterCache = new Map<string, Intl.DateTimeFormat>();

function partsFormatter(timeZone: string): Intl.DateTimeFormat {
  let formatter = partsFormatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hour12: false,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    partsFormatterCache.set(timeZone, formatter);
  }
  return formatter;
}

export interface ZonedParts {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
}

export function zonedParts(date: Date, timeZone: string): ZonedParts {
  const parts = partsFormatter(timeZone).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes): number => {
    const value = parts.find((part) => part.type === type)?.value ?? "0";
    return Number.parseInt(value === "24" ? "0" : value, 10);
  };
  return {
    year: get("year"),
    month: get("month"),
    day: get("day"),
    hour: get("hour"),
    minute: get("minute"),
    second: get("second"),
  };
}

function timeZoneOffsetMs(date: Date, timeZone: string): number {
  const parts = zonedParts(date, timeZone);
  const asUtc = Date.UTC(
    parts.year,
    parts.month - 1,
    parts.day,
    parts.hour,
    parts.minute,
    parts.second,
  );
  return asUtc - Math.floor(date.getTime() / 1000) * 1000;
}

/** Convert a wall-clock time in `timeZone` to a UTC instant. */
export function zonedTimeToUtc(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  second: number,
  timeZone: string,
): Date {
  const naive = Date.UTC(year, month - 1, day, hour, minute, second);
  let candidate = naive;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const offset = timeZoneOffsetMs(new Date(candidate), timeZone);
    candidate = naive - offset;
  }
  return new Date(candidate);
}

/** UTC midnight Date that represents the pharmacy-local calendar date of `at`. */
export function localDateOnly(at: Date, timeZone: string): Date {
  const parts = zonedParts(at, timeZone);
  return new Date(Date.UTC(parts.year, parts.month - 1, parts.day));
}

export function todayInTimeZone(timeZone: string, at: Date = new Date()): Date {
  return localDateOnly(at, timeZone);
}

/** [start, end) UTC instants for the pharmacy-local day containing `at`. */
export function zonedDayRange(
  timeZone: string,
  at: Date = new Date(),
): { start: Date; end: Date } {
  const parts = zonedParts(at, timeZone);
  const start = zonedTimeToUtc(parts.year, parts.month - 1 + 1, parts.day, 0, 0, 0, timeZone);
  const nextDay = addDaysToDateOnly(new Date(Date.UTC(parts.year, parts.month - 1, parts.day)), 1);
  const nextParts = {
    year: nextDay.getUTCFullYear(),
    month: nextDay.getUTCMonth() + 1,
    day: nextDay.getUTCDate(),
  };
  const end = zonedTimeToUtc(nextParts.year, nextParts.month, nextParts.day, 0, 0, 0, timeZone);
  return { start, end };
}

/** [start, end) UTC instants for the pharmacy-local month containing `at`. */
export function zonedMonthRange(
  timeZone: string,
  at: Date = new Date(),
): { start: Date; end: Date } {
  const parts = zonedParts(at, timeZone);
  const start = zonedTimeToUtc(parts.year, parts.month, 1, 0, 0, 0, timeZone);
  const endMonth = parts.month === 12 ? 1 : parts.month + 1;
  const endYear = parts.month === 12 ? parts.year + 1 : parts.year;
  const end = zonedTimeToUtc(endYear, endMonth, 1, 0, 0, 0, timeZone);
  return { start, end };
}

export function addDaysToDateOnly(date: Date, days: number): Date {
  const copy = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  copy.setUTCDate(copy.getUTCDate() + days);
  return copy;
}

export function addMonthsToDateOnly(date: Date, months: number): Date {
  const copy = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  copy.setUTCMonth(copy.getUTCMonth() + months);
  return copy;
}

export function daysBetween(from: Date, to: Date): number {
  const a = Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate());
  const b = Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate());
  return Math.round((b - a) / 86_400_000);
}

export function dateOnlyToIso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function parseDateOnly(value: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    throw new Error(`Invalid date: ${value}`);
  }
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
}

export function isDateOnlyString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = parseDateOnly(value);
  return dateOnlyToIso(date) === value;
}

export function formatDateLabel(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(date);
}

export function startOfMonthMonthsAgo(timeZone: string, monthsAgo: number): Date {
  const today = todayInTimeZone(timeZone);
  return addMonthsToDateOnly(new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1)), -monthsAgo);
}
