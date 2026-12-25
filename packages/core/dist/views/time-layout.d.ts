import type { CalendarEvent } from "../model/types.ts";
export interface TimedPlacement {
    event: CalendarEvent;
    start: number;
    end: number;
    column: number;
    columns: number;
}
/** Place timed events on a day column by wall-clock start and duration. */
export declare function layoutTimedEvents(events: CalendarEvent[], day: string, zone: string): TimedPlacement[];
