import type { EventInput, EventProvider, EventQuery } from "../model/types.ts";
/** Explicitly opt in. Provider only sends country and year, never private calendar data. */
export declare class NagerHolidayProvider implements EventProvider {
    readonly country: string;
    readonly request: typeof fetch;
    constructor(country?: string, request?: typeof fetch);
    list(query: EventQuery): Promise<EventInput[]>;
}
