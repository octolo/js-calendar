import type { EventInput, EventProvider, EventQuery } from "@octolo/js-calendar";
/** Official French public holidays. The demo never sends private calendar data. */
export declare class FrenchHolidayProvider implements EventProvider {
    readonly zone: string;
    readonly request: typeof fetch;
    constructor(zone?: string, request?: typeof fetch);
    list(query: EventQuery): Promise<EventInput[]>;
}
/** Official school vacations from data.education.gouv.fr, one academy. */
export declare class SchoolHolidayProvider implements EventProvider {
    readonly academy: string;
    readonly request: typeof fetch;
    constructor(academy?: string, request?: typeof fetch);
    list(query: EventQuery): Promise<EventInput[]>;
}
/** Nominis saint of the day. One request per civil day, so the range stays bounded. */
export declare class NominisSaintProvider implements EventProvider {
    #private;
    readonly request: typeof fetch;
    readonly maxDays: number;
    constructor(request?: typeof fetch, maxDays?: number);
    list(query: EventQuery): Promise<EventInput[]>;
}
