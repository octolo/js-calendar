import type { Day, DayRange } from "@octolo/js-calendar-temporal";
import type { CalendarEvent, EventInput, EventSource, Permission } from "./types.ts";
export declare function eventKey(event: Pick<CalendarEvent, "sourceId" | "id">): string;
export declare function normalizeEvent(raw: EventInput, sourceId: string): CalendarEvent;
export declare function overlaps(event: CalendarEvent, range: DayRange, zone: string, instants?: {
    start: string;
    end: string;
}): boolean;
export declare function eventOnDay(event: CalendarEvent, day: Day, zone: string): boolean;
export declare function eventDay(event: CalendarEvent, zone: string): Day;
/** Nearest visible event strictly outside the current page range. */
export declare function adjacentVisibleEvent(events: readonly CalendarEvent[], range: DayRange, zone: string, delta: number): CalendarEvent | undefined;
export declare function eventLastDay(event: CalendarEvent, zone: string): Day;
export declare function isInfoEvent(event: {
    display?: string;
}): boolean;
/** Human schedule for tooltips: clock time, or the covered period. */
export declare function eventSchedule(event: CalendarEvent, locale: string, zone: string, calendarSystem?: string): string;
export declare function sortEvents(a: CalendarEvent, b: CalendarEvent): number;
export declare function canEvent(source: EventSource, event: CalendarEvent, action: Permission): boolean;
export declare function canCreateSource(source: EventSource): boolean;
/** Event payloads are data, not functions; accept reactive JSON records. */
export declare function cloneEventData<T>(data: T): T;
export declare function mapEventFields(raw: unknown, fields: Record<string, string>): EventInput;
export declare function readField(object: unknown, path: string): unknown;
