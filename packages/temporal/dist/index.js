// packages/temporal/src/index.ts
var ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
var DAY_MS = 864e5;
function isDay(value) {
  if (typeof value !== "string" || !ISO_DAY.test(value)) return false;
  const ms = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(ms) && new Date(ms).toISOString().slice(0, 10) === value;
}
function assertDay(value) {
  if (!isDay(value))
    throw new TypeError(`Invalid civil date: ${String(value)}`);
}
function utcDate(day) {
  assertDay(day);
  return /* @__PURE__ */ new Date(`${day}T12:00:00Z`);
}
function addDays(day, amount) {
  const d = utcDate(day);
  d.setUTCDate(d.getUTCDate() + amount);
  return d.toISOString().slice(0, 10);
}
function daysBetween(a, b) {
  return Math.round((utcDate(b).getTime() - utcDate(a).getTime()) / DAY_MS);
}
function daysIn(range, max = 400) {
  const n = daysBetween(range.start, range.end);
  if (n < 0 || n > max)
    throw new RangeError(`Range must contain 0\u2013${max} days`);
  return Array.from({ length: n }, (_, i) => addDays(range.start, i));
}
function weekday(day) {
  return utcDate(day).getUTCDay();
}
function startOfWeek(day, weekStartsOn = 1) {
  return addDays(day, -((weekday(day) - weekStartsOn + 7) % 7));
}
function weekNumber(day, weekStartsOn = 1) {
  const start = startOfWeek(day, weekStartsOn);
  const pivot = addDays(start, 3);
  const year = Number(pivot.slice(0, 4));
  const firstStart = startOfWeek(`${year}-01-01`, weekStartsOn);
  const week1 = Number(addDays(firstStart, 3).slice(0, 4)) < year ? addDays(firstStart, 7) : firstStart;
  return 1 + daysBetween(week1, start) / 7;
}
var formatterCache = /* @__PURE__ */ new Map();
function formatter(locale, options) {
  const key = JSON.stringify([locale, options]);
  let f = formatterCache.get(key);
  if (!f) {
    f = new Intl.DateTimeFormat(locale, options);
    if (formatterCache.size >= 128) formatterCache.clear();
    formatterCache.set(key, f);
  }
  return f;
}
function civilDay(instant, timeZone) {
  const parts = formatter("en-CA", {
    calendar: "gregory",
    numberingSystem: "latn",
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(new Date(instant));
  const g = (type) => parts.find((p) => p.type === type)?.value;
  return `${g("year")?.padStart(4, "0")}-${g("month")}-${g("day")}`;
}
function today(timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone) {
  return civilDay(/* @__PURE__ */ new Date(), timeZone);
}
function formatDay(day, locale, calendar = "gregory", options = { dateStyle: "full" }) {
  return formatter(locale, { ...options, calendar, timeZone: "UTC" }).format(
    utcDate(day)
  );
}
function formatTime(instant, locale, timeZone) {
  return formatter(locale, {
    timeZone,
    hour: "2-digit",
    minute: "2-digit"
  }).format(new Date(instant));
}
function monthKey(day, calendar) {
  return formatter("en-US", {
    calendar,
    timeZone: "UTC",
    year: "numeric",
    month: "long",
    era: "short"
  }).formatToParts(utcDate(day)).filter((p) => p.type !== "literal").map((p) => `${p.type}:${p.value}`).join("|");
}
function monthRange(day, calendar = "gregory", locale = "fr-FR") {
  const key = monthKey(day, calendar);
  let start = day, end = addDays(day, 1), tries = 0;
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
    label: formatDay(day, locale, calendar, { month: "long", year: "numeric" })
  };
}
function monthGrid(day, calendar = "gregory", weekStartsOn = 1, locale = "fr-FR") {
  const range = monthRange(day, calendar, locale);
  const start = startOfWeek(range.start, weekStartsOn);
  const end = startOfWeek(addDays(range.end, -1), weekStartsOn);
  return { ...range, visible: { start, end: addDays(end, 7) } };
}
function timeZoneSupported(zone) {
  try {
    formatter("en", { timeZone: zone }).format();
    return true;
  } catch {
    return false;
  }
}
function calendarSupported(calendar) {
  try {
    return formatter("en", { calendar }).resolvedOptions().calendar === calendar;
  } catch {
    return false;
  }
}
function wallParts(instant, timeZone) {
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
    hourCycle: "h23"
  }).formatToParts(new Date(instant));
  const g = (t) => p.find((x) => x.type === t)?.value ?? "";
  return `${g("year").padStart(4, "0")}-${g("month")}-${g("day")}T${g("hour")}:${g("minute")}:${g("second")}`;
}
function instantToWall(instant, timeZone) {
  return wallParts(Date.parse(instant), timeZone).slice(0, 16);
}
function wallToInstant(wall, timeZone, disambiguation = "earlier") {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(wall))
    throw new TypeError("Expected ISO wall date/time");
  assertDay(wall.slice(0, 10));
  const full = wall.length === 16 ? `${wall}:00` : wall;
  if (Number(full.slice(11, 13)) > 23 || Number(full.slice(14, 16)) > 59 || Number(full.slice(17, 19)) > 59)
    throw new RangeError("Invalid local time");
  const naive = Date.parse(`${full}Z`);
  const offsets = /* @__PURE__ */ new Set();
  for (const hours of [-36, -12, 0, 12, 36]) {
    const sample = naive + hours * 36e5;
    offsets.add(Date.parse(`${wallParts(sample, timeZone)}Z`) - sample);
  }
  const matches = [...offsets].map((o) => naive - o).filter((t) => wallParts(t, timeZone) === full).sort((a, b) => a - b);
  if (!matches.length)
    throw new RangeError("Local time does not exist in this time zone");
  if (matches.length > 1 && disambiguation === "reject")
    throw new RangeError("Ambiguous local time");
  return new Date(
    disambiguation === "later" ? matches[matches.length - 1] : matches[0]
  ).toISOString();
}
var instantRanges = /* @__PURE__ */ new Map();
function rangeInstants(range, timeZone) {
  const key = JSON.stringify([range.start, range.end, timeZone]);
  const cached = instantRanges.get(key);
  if (cached) return cached;
  const boundary = (day) => {
    try {
      return wallToInstant(`${day}T00:00`, timeZone);
    } catch {
      for (let m = 1; m < 1440; m++) {
        try {
          return wallToInstant(
            `${day}T${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`,
            timeZone
          );
        } catch {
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
function compareDays(a, b) {
  return a.localeCompare(b);
}
function yearKey(day, calendar) {
  return formatter("en-US", {
    calendar,
    timeZone: "UTC",
    year: "numeric",
    era: "short"
  }).formatToParts(utcDate(day)).filter((p) => p.type !== "literal").map((p) => `${p.type}:${p.value}`).join("|");
}
function yearRange(day, calendar = "gregory", locale = "fr-FR") {
  const key = yearKey(day, calendar);
  let start = day, end = addDays(day, 1), tries = 0;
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
    label: formatDay(day, locale, calendar, { year: "numeric" })
  };
}
function monthDayKey(day, calendar) {
  return formatter("en-US", {
    calendar,
    timeZone: "UTC",
    month: "long",
    day: "numeric"
  }).format(utcDate(day));
}
function monthKeyOnly(day, calendar) {
  return formatter("en-US", {
    calendar,
    timeZone: "UTC",
    month: "long"
  }).format(utcDate(day));
}
function shiftYear(day, delta, calendar = "gregory") {
  let current = yearRange(day, calendar);
  let result = day;
  const wanted = monthDayKey(day, calendar);
  const month = monthKeyOnly(day, calendar);
  for (let i = 0; i < Math.abs(delta); i++) {
    current = yearRange(
      delta > 0 ? current.end : addDays(current.start, -1),
      calendar
    );
    let sameMonth;
    let match;
    for (let cursor = current.start; cursor < current.end; cursor = addDays(cursor, 1)) {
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
function shiftMonth(day, delta, calendar = "gregory") {
  let current = monthRange(day, calendar);
  let result = day;
  const offset = daysBetween(current.start, day);
  for (let i = 0; i < Math.abs(delta); i++) {
    current = monthRange(
      delta > 0 ? current.end : addDays(current.start, -1),
      calendar
    );
    result = addDays(
      current.start,
      Math.min(offset, daysBetween(current.start, current.end) - 1)
    );
  }
  return result;
}
export {
  addDays,
  assertDay,
  calendarSupported,
  civilDay,
  compareDays,
  daysBetween,
  daysIn,
  formatDay,
  formatTime,
  instantToWall,
  isDay,
  monthGrid,
  monthRange,
  rangeInstants,
  shiftMonth,
  shiftYear,
  startOfWeek,
  timeZoneSupported,
  today,
  utcDate,
  wallToInstant,
  weekNumber,
  weekday,
  yearRange
};
