import {
  addDays,
  assertDay,
  civilDay,
  formatDay,
  formatTime,
  instantToWall,
  isDay,
  rangeInstants,
} from "@octolo/js-calendar-temporal";
import type { Day, DayRange } from "@octolo/js-calendar-temporal";
import type {
  CalendarEvent,
  EventInput,
  EventSource,
  Permission,
} from "./types.ts";

const OFFSET =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/i;
function timed(value: unknown): string {
  if (
    typeof value !== "string" ||
    !OFFSET.test(value) ||
    !isDay(value.slice(0, 10)) ||
    Number(value.slice(11, 13)) > 23 ||
    !Number.isFinite(Date.parse(value))
  )
    throw new TypeError("Timed events require ISO timestamps with offset");
  return new Date(value).toISOString();
}
export function eventKey(
  event: Pick<CalendarEvent, "sourceId" | "id">,
): string {
  return JSON.stringify([event.sourceId, event.id]);
}
export function normalizeEvent(
  raw: EventInput,
  sourceId: string,
): CalendarEvent {
  if (
    !raw ||
    typeof raw !== "object" ||
    raw.id == null ||
    String(raw.id) === ""
  )
    throw new TypeError("Event id is required");
  if (typeof raw.title !== "string")
    throw new TypeError("Event title must be a string");
  if (raw.allDay !== undefined && typeof raw.allDay !== "boolean")
    throw new TypeError("allDay must be a boolean");
  if (
    raw.display !== undefined &&
    raw.display !== "event" &&
    raw.display !== "info"
  )
    throw new TypeError("display must be event or info");
  const allDay = raw.allDay ?? isDay(raw.start);
  let start: string, end: string | undefined;
  if (allDay) {
    assertDay(raw.start);
    start = raw.start;
    end = raw.end ?? addDays(start, 1);
    assertDay(end);
    if (end <= start)
      throw new RangeError("All-day end is exclusive and must follow start");
  } else {
    start = timed(raw.start);
    end = raw.end ? timed(raw.end) : undefined;
    if (end && end < start) throw new RangeError("End must not precede start");
  }
  return {
    ...raw,
    id: String(raw.id),
    sourceId,
    title: raw.title,
    start,
    end,
    allDay,
  } as CalendarEvent;
}
export function overlaps(
  event: CalendarEvent,
  range: DayRange,
  zone: string,
  instants = rangeInstants(range, zone),
): boolean {
  if (event.allDay)
    return (
      event.start < range.end &&
      (event.end ?? addDays(event.start, 1)) > range.start
    );
  const end = event.end ?? event.start;
  return (
    event.start < instants.end &&
    (end === event.start ? end >= instants.start : end > instants.start)
  );
}
export function eventOnDay(
  event: CalendarEvent,
  day: Day,
  zone: string,
): boolean {
  return overlaps(event, { start: day, end: addDays(day, 1) }, zone);
}
export function eventDay(event: CalendarEvent, zone: string): Day {
  return event.allDay ? event.start : civilDay(event.start, zone);
}
/** Nearest visible event strictly outside the current page range. */
export function adjacentVisibleEvent(
  events: readonly CalendarEvent[],
  range: DayRange,
  zone: string,
  delta: number,
): CalendarEvent | undefined {
  const ranked = events
    .filter((event) => !overlaps(event, range, zone))
    .filter((event) =>
      delta > 0
        ? eventDay(event, zone) >= range.end
        : eventLastDay(event, zone) < range.start,
    )
    .sort((a, b) => {
      const left = delta > 0 ? eventDay(a, zone) : eventLastDay(a, zone);
      const right = delta > 0 ? eventDay(b, zone) : eventLastDay(b, zone);
      return delta > 0
        ? left.localeCompare(right) || sortEvents(a, b)
        : right.localeCompare(left) || sortEvents(b, a);
    });
  return ranked[0];
}
export function eventLastDay(event: CalendarEvent, zone: string): Day {
  if (event.allDay) return addDays(event.end ?? addDays(event.start, 1), -1);
  const start = civilDay(event.start, zone);
  if (!event.end || event.end <= event.start) return start;
  const endDay = civilDay(event.end, zone);
  if (instantToWall(event.end, zone).slice(11, 16) === "00:00") {
    const previous = addDays(endDay, -1);
    return previous < start ? start : previous;
  }
  return endDay;
}
function civilLabel(day: Day, locale: string, calendarSystem: string): string {
  return formatDay(day, locale, calendarSystem, {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}
export function isInfoEvent(event: { display?: string }) {
  return event.display === "info";
}
/** Human schedule for tooltips: clock time, or the covered period. */
export function eventSchedule(
  event: CalendarEvent,
  locale: string,
  zone: string,
  calendarSystem = "gregory",
): string {
  const start = eventDay(event, zone),
    end = eventLastDay(event, zone);
  if (end > start) {
    if (event.allDay)
      return `${civilLabel(start, locale, calendarSystem)} – ${civilLabel(end, locale, calendarSystem)}`;
    return `${civilLabel(start, locale, calendarSystem)} ${formatTime(event.start, locale, zone)} – ${civilLabel(end, locale, calendarSystem)} ${formatTime(event.end!, locale, zone)}`;
  }
  if (event.allDay) return "Journée";
  const from = formatTime(event.start, locale, zone);
  return event.end ? `${from} – ${formatTime(event.end, locale, zone)}` : from;
}
export function sortEvents(a: CalendarEvent, b: CalendarEvent): number {
  return (
    a.start.localeCompare(b.start) ||
    a.title.localeCompare(b.title) ||
    eventKey(a).localeCompare(eventKey(b))
  );
}
export function canEvent(
  source: EventSource,
  event: CalendarEvent,
  action: Permission,
): boolean {
  const s = source.permissions?.[action],
    e = event.permissions?.[action];
  if (
    s === false ||
    e === false ||
    source.permissions?.view === false ||
    event.permissions?.view === false
  )
    return false;
  if (action === "view") return true;
  if (action === "respond") return e === true;
  if (
    !source.editable ||
    !source.provider[
      action === "delete"
        ? "remove"
        : action === "duplicate"
          ? "create"
          : "update"
    ]
  )
    return false;
  if (action === "move" || action === "resize")
    return (
      source.permissions?.edit !== false && event.permissions?.edit !== false
    );
  if (action === "delete" || action === "duplicate") {
    if (source.permissions?.edit === false && s !== true) return false;
    if (event.permissions?.edit === false && e !== true) return false;
  }
  return true;
}
export function canCreateSource(source: EventSource): boolean {
  if (source.display === "info") return false;
  if (!source.provider.create) return false;
  if (source.permissions?.edit === false) return false;
  if (source.creatable === false) return false;
  if (source.creatable === true) return true;
  return source.editable === true;
}
/** Event payloads are data, not functions; accept reactive JSON records. */
export function cloneEventData<T>(data: T): T {
  try {
    return structuredClone(data);
  } catch {
    return JSON.parse(JSON.stringify(data)) as T;
  }
}
export function mapEventFields(
  raw: unknown,
  fields: Record<string, string>,
): EventInput {
  if (!raw || typeof raw !== "object")
    throw new TypeError("Event payload must be an object");
  const event = { ...(raw as Record<string, unknown>) };
  for (const [key, path] of Object.entries(fields)) {
    if (!path) throw new TypeError(`Invalid field path for ${key}`);
    event[key] = readField(raw, path);
  }
  return event as EventInput;
}
export function readField(object: unknown, path: string): unknown {
  let value = object;
  for (const key of path.split(".")) {
    if (
      !value ||
      typeof value !== "object" ||
      !Object.hasOwn(value, key) ||
      ["__proto__", "constructor", "prototype"].includes(key)
    )
      return undefined;
    value = (value as Record<string, unknown>)[key];
  }
  return value;
}
