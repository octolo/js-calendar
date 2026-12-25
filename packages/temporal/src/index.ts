/** Civil ISO dates are stored separately from timed instants. Ranges are half-open. */
export type Day = string;
export interface DayRange {
  start: Day;
  end: Day;
}
export interface MonthRange extends DayRange {
  label: string;
}
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 86400000;
export function isDay(value: unknown): value is Day {
  if (typeof value !== "string" || !ISO_DAY.test(value)) return false;
  const ms = Date.parse(`${value}T00:00:00Z`);
  return (
    Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === value
  );
}
export function assertDay(value: unknown): asserts value is Day {
  if (!isDay(value))
    throw new TypeError(`Invalid civil date: ${String(value)}`);
}
export function utcDate(day: Day): Date {
  assertDay(day);
  return new Date(`${day}T12:00:00Z`);
}
export function addDays(day: Day, amount: number): Day {
  const d = utcDate(day);
  d.setUTCDate(d.getUTCDate() + amount);
  return d.toISOString().slice(0, 10);
}
export function daysBetween(a: Day, b: Day): number {
  return Math.round((utcDate(b).getTime() - utcDate(a).getTime()) / DAY_MS);
}
export function daysIn(range: DayRange, max = 400): Day[] {
  const n = daysBetween(range.start, range.end);
  if (n < 0 || n > max)
    throw new RangeError(`Range must contain 0–${max} days`);
  return Array.from({ length: n }, (_, i) => addDays(range.start, i));
}
export function weekday(day: Day): number {
  return utcDate(day).getUTCDay();
}
export function startOfWeek(day: Day, weekStartsOn = 1): Day {
  return addDays(day, -((weekday(day) - weekStartsOn + 7) % 7));
}
/** Week number aligned with the displayed week; Monday start matches ISO-8601. */
export function weekNumber(day: Day, weekStartsOn = 1): number {
  const start = startOfWeek(day, weekStartsOn);
  const pivot = addDays(start, 3);
  const year = Number(pivot.slice(0, 4));
  const firstStart = startOfWeek(`${year}-01-01`, weekStartsOn);
  const week1 =
    Number(addDays(firstStart, 3).slice(0, 4)) < year
      ? addDays(firstStart, 7)
      : firstStart;
  return 1 + daysBetween(week1, start) / 7;
}
const formatterCache = new Map<string, Intl.DateTimeFormat>();
function formatter(
  locale: string,
  options: Intl.DateTimeFormatOptions,
): Intl.DateTimeFormat {
  const key = JSON.stringify([locale, options]);
  let f = formatterCache.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(locale, options);
    if (formatterCache.size >= 128) formatterCache.clear();
    formatterCache.set(key, f);
  }
  return f;
}
export function civilDay(
  instant: Date | string | number,
  timeZone: string,
): Day {
  const parts = formatter("en-CA", {
    calendar: "gregory",
    numberingSystem: "latn",
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(instant));
  const g = (type: string) => parts.find((p) => p.type === type)?.value;
  return `${g("year")?.padStart(4, "0")}-${g("month")}-${g("day")}`;
}
export function today(
  timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone,
): Day {
  return civilDay(new Date(), timeZone);
}
export function formatDay(
  day: Day,
  locale: string,
  calendar = "gregory",
  options: Intl.DateTimeFormatOptions = { dateStyle: "full" },
): string {
  return formatter(locale, { ...options, calendar, timeZone: "UTC" }).format(
    utcDate(day),
  );
}
export function formatTime(
  instant: string,
  locale: string,
  timeZone: string,
): string {
  return formatter(locale, {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(instant));
}
function monthKey(day: Day, calendar: string): string {
  return formatter("en-US", {
    calendar,
    timeZone: "UTC",
    year: "numeric",
    month: "long",
    era: "short",
  })
    .formatToParts(utcDate(day))
    .filter((p) => p.type !== "literal")
    .map((p) => `${p.type}:${p.value}`)
    .join("|");
}
/** Compute actual calendar month boundaries (including variable / leap months), not a Gregorian overlay. */
export function monthRange(
  day: Day,
  calendar = "gregory",
  locale = "fr-FR",
): MonthRange {
  const key = monthKey(day, calendar);
  let start = day,
    end = addDays(day, 1),
    tries = 0;
  while (monthKey(addDays(start, -1), calendar) === key) {
    if (++tries > 45) throw new RangeError("Unsupported month length");
    start = addDays(start, -1);
  }
  tries = 0;
  while (monthKey(end, calendar) === key) {
    if (++tries > 45) throw new RangeError("Unsupported month length");
    end = addDays(end, 1);
  }
  return {
    start,
    end,
    label: formatDay(day, locale, calendar, { month: "long", year: "numeric" }),
  };
}
export function monthGrid(
  day: Day,
  calendar = "gregory",
  weekStartsOn = 1,
  locale = "fr-FR",
): MonthRange & { visible: DayRange } {
  const range = monthRange(day, calendar, locale);
  const start = startOfWeek(range.start, weekStartsOn);
  const end = startOfWeek(addDays(range.end, -1), weekStartsOn);
  return { ...range, visible: { start, end: addDays(end, 7) } };
}
export function timeZoneSupported(zone: string): boolean {
  try {
    formatter("en", { timeZone: zone }).format();
    return true;
  } catch {
    return false;
  }
}
export function calendarSupported(calendar: string): boolean {
  try {
    return (
      formatter("en", { calendar }).resolvedOptions().calendar === calendar
    );
  } catch {
    return false;
  }
}
function wallParts(instant: number, timeZone: string): string {
  const p = formatter("en-CA", {
    timeZone,
    calendar: "gregory",
    numberingSystem: "latn",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(instant));
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? "";
  return `${g("year").padStart(4, "0")}-${g("month")}-${g("day")}T${g("hour")}:${g("minute")}:${g("second")}`;
}
export function instantToWall(instant: string, timeZone: string): string {
  return wallParts(Date.parse(instant), timeZone).slice(0, 16);
}
/** Explicitly reject missing local times; choose earlier instant for repeated times unless requested otherwise. */
export function wallToInstant(
  wall: string,
  timeZone: string,
  disambiguation: "earlier" | "later" | "reject" = "earlier",
): string {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(wall))
    throw new TypeError("Expected ISO wall date/time");
  assertDay(wall.slice(0, 10));
  const full = wall.length === 16 ? `${wall}:00` : wall;
  if (
    Number(full.slice(11, 13)) > 23 ||
    Number(full.slice(14, 16)) > 59 ||
    Number(full.slice(17, 19)) > 59
  )
    throw new RangeError("Invalid local time");
  const naive = Date.parse(`${full}Z`);
  const offsets = new Set<number>();
  for (const hours of [-36, -12, 0, 12, 36]) {
    const sample = naive + hours * 3600000;
    offsets.add(Date.parse(`${wallParts(sample, timeZone)}Z`) - sample);
  }
  const matches = [...offsets]
    .map((o) => naive - o)
    .filter((t) => wallParts(t, timeZone) === full)
    .sort((a, b) => a - b);
  if (!matches.length)
    throw new RangeError("Local time does not exist in this time zone");
  if (matches.length > 1 && disambiguation === "reject")
    throw new RangeError("Ambiguous local time");
  return new Date(
    disambiguation === "later" ? matches[matches.length - 1] : matches[0],
  ).toISOString();
}
const instantRanges = new Map<string, { start: string; end: string }>();
export function rangeInstants(
  range: DayRange,
  timeZone: string,
): { start: string; end: string } {
  const key = JSON.stringify([range.start, range.end, timeZone]);
  const cached = instantRanges.get(key);
  if (cached) return cached;
  const boundary = (day: Day) => {
    try {
      return wallToInstant(`${day}T00:00`, timeZone);
    } catch {
      for (let m = 1; m < 1440; m++) {
        try {
          return wallToInstant(
            `${day}T${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`,
            timeZone,
          );
        } catch {
          /* missing local minute */
        }
      }
      return wallToInstant(`${addDays(day, 1)}T00:00`, timeZone);
    }
  };
  const result = { start: boundary(range.start), end: boundary(range.end) };
  if (instantRanges.size >= 2048) instantRanges.clear();
  instantRanges.set(key, result);
  return result;
}
export function compareDays(a: Day, b: Day): number {
  return a.localeCompare(b);
}
function yearKey(day: Day, calendar: string): string {
  return formatter("en-US", {
    calendar,
    timeZone: "UTC",
    year: "numeric",
    era: "short",
  })
    .formatToParts(utcDate(day))
    .filter((p) => p.type !== "literal")
    .map((p) => `${p.type}:${p.value}`)
    .join("|");
}
/** Compute the real calendar year that contains the given day. */
export function yearRange(
  day: Day,
  calendar = "gregory",
  locale = "fr-FR",
): MonthRange {
  const key = yearKey(day, calendar);
  let start = day,
    end = addDays(day, 1),
    tries = 0;
  while (yearKey(addDays(start, -1), calendar) === key) {
    if (++tries > 420) throw new RangeError("Unsupported year length");
    start = addDays(start, -1);
  }
  tries = 0;
  while (yearKey(end, calendar) === key) {
    if (++tries > 420) throw new RangeError("Unsupported year length");
    end = addDays(end, 1);
  }
  return {
    start,
    end,
    label: formatDay(day, locale, calendar, { year: "numeric" }),
  };
}
function monthDayKey(day: Day, calendar: string): string {
  return formatter("en-US", {
    calendar,
    timeZone: "UTC",
    month: "long",
    day: "numeric",
  }).format(utcDate(day));
}
function monthKeyOnly(day: Day, calendar: string): string {
  return formatter("en-US", {
    calendar,
    timeZone: "UTC",
    month: "long",
  }).format(utcDate(day));
}
export function shiftYear(day: Day, delta: number, calendar = "gregory"): Day {
  let current = yearRange(day, calendar);
  let result = day;
  const wanted = monthDayKey(day, calendar);
  const month = monthKeyOnly(day, calendar);
  for (let i = 0; i < Math.abs(delta); i++) {
    current = yearRange(
      delta > 0 ? current.end : addDays(current.start, -1),
      calendar,
    );
    let sameMonth: Day | undefined;
    let match: Day | undefined;
    for (
      let cursor = current.start;
      cursor < current.end;
      cursor = addDays(cursor, 1)
    ) {
      if (monthKeyOnly(cursor, calendar) === month) sameMonth = cursor;
      if (monthDayKey(cursor, calendar) === wanted) {
        match = cursor;
        break;
      }
    }
    result = match ?? sameMonth ?? addDays(current.end, -1);
  }
  return result;
}
export function shiftMonth(day: Day, delta: number, calendar = "gregory"): Day {
  let current = monthRange(day, calendar);
  let result = day;
  const offset = daysBetween(current.start, day);
  for (let i = 0; i < Math.abs(delta); i++) {
    current = monthRange(
      delta > 0 ? current.end : addDays(current.start, -1),
      calendar,
    );
    result = addDays(
      current.start,
      Math.min(offset, daysBetween(current.start, current.end) - 1),
    );
  }
  return result;
}
