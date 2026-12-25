import type { Day, DayRange } from "@octolo/js-calendar-temporal";
type ViewName = "year" | "month" | "week" | "day" | "agenda";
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
export declare function normalizeCalendarSystem(system: string): string;
export declare function assertWeekStartsOn(weekStartsOn: number): void;
/** Visible civil days for a calendar page, independent of the DOM widget. */
export declare function calendarPage(query: CalendarPageQuery): CalendarPage;
export {};
