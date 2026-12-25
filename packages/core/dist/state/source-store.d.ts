import type { CalendarEvent, EventSource, EventQuery } from "../model/types.ts";
export type SourceStatus = "idle" | "loading" | "ready" | "error" | "disabled";
export interface SourceState {
    source: EventSource;
    enabled: boolean;
    status: SourceStatus;
    error?: string;
    events: CalendarEvent[];
    lastLoaded?: number;
    cache: Map<string, {
        events: CalendarEvent[];
        at: number;
    }>;
}
export declare class SourceStore {
    #private;
    readonly states: Map<string, SourceState>;
    constructor(sources: EventSource[]);
    invalidate(id?: string): void;
    abort(): void;
    peek(query: EventQuery): Promise<CalendarEvent[]>;
    all(query: EventQuery): CalendarEvent[];
    load(query: EventQuery, notify: () => void, force?: boolean): Promise<void>;
}
