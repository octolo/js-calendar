/** Civil ISO dates are stored separately from timed instants. Ranges are half-open. */
export type Day = string;
export interface DayRange {
    start: Day;
    end: Day;
}
export interface MonthRange extends DayRange {
    label: string;
}
export declare function isDay(value: unknown): value is Day;
export declare function assertDay(value: unknown): asserts value is Day;
export declare function utcDate(day: Day): Date;
export declare function addDays(day: Day, amount: number): Day;
export declare function daysBetween(a: Day, b: Day): number;
export declare function daysIn(range: DayRange, max?: number): Day[];
export declare function weekday(day: Day): number;
export declare function startOfWeek(day: Day, weekStartsOn?: number): Day;
/** Week number aligned with the displayed week; Monday start matches ISO-8601. */
export declare function weekNumber(day: Day, weekStartsOn?: number): number;
export declare function civilDay(instant: Date | string | number, timeZone: string): Day;
export declare function today(timeZone?: string): Day;
export declare function formatDay(day: Day, locale: string, calendar?: string, options?: Intl.DateTimeFormatOptions): string;
export declare function formatTime(instant: string, locale: string, timeZone: string): string;
/** Compute actual calendar month boundaries (including variable / leap months), not a Gregorian overlay. */
export declare function monthRange(day: Day, calendar?: string, locale?: string): MonthRange;
export declare function monthGrid(day: Day, calendar?: string, weekStartsOn?: number, locale?: string): MonthRange & {
    visible: DayRange;
};
export declare function timeZoneSupported(zone: string): boolean;
export declare function calendarSupported(calendar: string): boolean;
export declare function instantToWall(instant: string, timeZone: string): string;
/** Explicitly reject missing local times; choose earlier instant for repeated times unless requested otherwise. */
export declare function wallToInstant(wall: string, timeZone: string, disambiguation?: "earlier" | "later" | "reject"): string;
export declare function rangeInstants(range: DayRange, timeZone: string): {
    start: string;
    end: string;
};
export declare function compareDays(a: Day, b: Day): number;
/** Compute the real calendar year that contains the given day. */
export declare function yearRange(day: Day, calendar?: string, locale?: string): MonthRange;
export declare function shiftYear(day: Day, delta: number, calendar?: string): Day;
export declare function shiftMonth(day: Day, delta: number, calendar?: string): Day;
