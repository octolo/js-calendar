import type { EventInput, EventProvider, EventQuery, EventSource, RestSourceConfig } from "../model/types.ts";
export interface PaginationOptions {
    type: "none" | "page" | "offset" | "cursor" | "next";
    pageParam?: string;
    offsetParam?: string;
    limitParam?: string;
    cursorParam?: string;
    pageSize?: number;
    firstPage?: number;
    itemsPath?: string;
    totalPath?: string;
    totalPagesPath?: string;
    nextPath?: string;
    maxPages?: number;
}
export interface RestOptions {
    endpoint: string;
    baseUrl?: string;
    range?: {
        startParam?: string;
        endParam?: string;
        format?: "day" | "instant";
    };
    pagination?: PaginationOptions;
    params?: Record<string, string>;
    headers?: HeadersInit;
    credentials?: RequestCredentials;
    fetch?: typeof fetch;
    map?: (raw: unknown) => EventInput;
    searchParam?: string;
    searchUrl?: string;
    fields?: Record<string, string>;
}
export declare function createRestSource(config: RestSourceConfig): EventSource;
export declare class RestEventProvider implements EventProvider {
    readonly options: RestOptions;
    constructor(options: RestOptions);
    list(query: EventQuery): Promise<EventInput[]>;
}
