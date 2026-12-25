import {
  addDays,
  assertDay,
  calendarSupported,
  daysIn,
  formatDay,
  monthGrid,
  monthRange,
  startOfWeek,
  yearRange,
} from "@octolo/js-calendar-temporal";
import type { Day, DayRange } from "@octolo/js-calendar-temporal";

type ViewName = "year" | "month" | "week" | "day" | "agenda";
const VIEWS: readonly ViewName[] = ["year", "month", "week", "day", "agenda"];

export interface CalendarPageQuery {
  date: Day;
  view?: ViewName;
  format?: ViewName;
  calendarSystem?: string;
  weekStartsOn?: number;
  agendaDays?: number;
  locale?: string;
}

export interface CalendarPage {
  date: Day;
  view: ViewName;
  format: ViewName;
  calendarSystem: string;
  weekStartsOn: number;
  agendaDays: number;
  month: DayRange;
  range: DayRange;
  days: Day[];
  label: string;
}

export function normalizeCalendarSystem(system: string): string {
  if (system === "gregorian" || system === "gregorien") return "gregory";
  return system;
}

export function assertWeekStartsOn(weekStartsOn: number): void {
  if (!Number.isInteger(weekStartsOn) || weekStartsOn < 0 || weekStartsOn > 6)
    throw new RangeError("weekStartsOn must be an integer from 0 to 6");
}

function viewOf(query: CalendarPageQuery): ViewName {
  if (query.view && query.format && query.view !== query.format)
    throw new TypeError("view and format must match");
  const view = query.view ?? query.format ?? "month";
  if (!VIEWS.includes(view)) throw new TypeError("Unsupported view");
  return view;
}

/** Visible civil days for a calendar page, independent of the DOM widget. */
export function calendarPage(query: CalendarPageQuery): CalendarPage {
  assertDay(query.date);
  const view = viewOf(query);
  const calendarSystem = normalizeCalendarSystem(
    query.calendarSystem ?? "gregory",
  );
  if (!calendarSupported(calendarSystem))
    throw new RangeError("Unsupported calendar system");
  const weekStartsOn = query.weekStartsOn ?? 1;
  assertWeekStartsOn(weekStartsOn);
  const agendaDays = query.agendaDays ?? 30;
  if (!Number.isInteger(agendaDays) || agendaDays < 1 || agendaDays > 365)
    throw new RangeError("Invalid agenda length");
  const locale = query.locale ?? "fr-FR";
  new Intl.DateTimeFormat(locale);
  const month = monthRange(query.date, calendarSystem, locale);
  const year = yearRange(query.date, calendarSystem, locale);
  let range: DayRange;
  if (view === "year") {
    range = { start: year.start, end: year.end };
  } else if (view === "month") {
    range = monthGrid(query.date, calendarSystem, weekStartsOn, locale).visible;
  } else if (view === "week") {
    const start = startOfWeek(query.date, weekStartsOn);
    range = { start, end: addDays(start, 7) };
  } else {
    range = {
      start: query.date,
      end: addDays(query.date, view === "agenda" ? agendaDays : 1),
    };
  }
  const label =
    view === "year"
      ? year.label
      : view === "month"
        ? month.label
        : view === "day"
          ? formatDay(query.date, locale, calendarSystem)
          : `${formatDay(range.start, locale, calendarSystem, {
              day: "numeric",
              month: "short",
            })} – ${formatDay(addDays(range.end, -1), locale, calendarSystem, {
              day: "numeric",
              month: "short",
              year: "numeric",
            })}`;
  return {
    date: query.date,
    view,
    format: view,
    calendarSystem,
    weekStartsOn,
    agendaDays,
    month: { start: month.start, end: month.end },
    range,
    days: daysIn(range),
    label,
  };
}
