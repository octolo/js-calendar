import type { EventInput, EventProvider, CalendarEvent, EventQuery } from "../model/types.ts";
export declare class MemoryEventProvider implements EventProvider {
    #private;
    constructor(events?: readonly EventInput[]);
    replace(events: readonly EventInput[]): void;
    list(query: EventQuery): EventInput[];
    create(event: EventInput): EventInput;
    update(id: string, patch: Partial<CalendarEvent>): EventInput;
    remove(id: string): void;
}
