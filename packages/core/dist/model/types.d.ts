import type { Day, DayRange } from "@octolo/js-calendar-temporal";
import type { CalendarPage, CalendarPageQuery } from "../page.ts";
export type ViewName = "year" | "month" | "week" | "day" | "agenda";
export type EventDisplay = "event" | "info";
export type Permission = "view" | "edit" | "move" | "resize" | "delete" | "respond" | "duplicate";
export type Permissions = Partial<Record<Permission, boolean>>;
export interface EventInput {
    id: string;
    sourceId?: string;
    title: string;
    start: string;
    end?: string;
    allDay?: boolean;
    type?: string;
    description?: string;
    location?: string;
    color?: string;
    status?: string;
    permissions?: Permissions;
    display?: EventDisplay;
    metadata?: Record<string, unknown>;
    [field: string]: unknown;
}
export interface CalendarEvent extends EventInput {
    sourceId: string;
}
export interface EventQuery extends DayRange {
    timeZone: string;
    instantStart: string;
    instantEnd: string;
    signal?: AbortSignal;
    search?: string;
    searchParam?: string;
}
export type EventFieldMap = Record<string, string>;
export interface SearchConfig {
    url?: string;
    param?: string;
    debounceMs?: number;
    baseUrl?: string;
    range?: {
        startParam?: string;
        endParam?: string;
        format?: "day" | "instant";
    };
    params?: Record<string, string>;
    headers?: HeadersInit;
    credentials?: RequestCredentials;
    fetch?: typeof fetch;
    map?: (raw: unknown) => EventInput;
    itemsPath?: string;
    fields?: EventFieldMap;
}
export interface EventProvider {
    list(query: EventQuery): Promise<readonly EventInput[]> | readonly EventInput[];
    create?(event: EventInput, signal?: AbortSignal): Promise<EventInput> | EventInput;
    update?(id: string, patch: Partial<CalendarEvent>, signal?: AbortSignal): Promise<EventInput> | EventInput;
    remove?(id: string, signal?: AbortSignal): Promise<void> | void;
}
export interface EventSource {
    id: string;
    label: string;
    provider: EventProvider;
    color?: string;
    enabled?: boolean;
    editable?: boolean;
    permissions?: Permissions;
    cacheMs?: number;
    display?: EventDisplay;
    /** Whether new events can be created in this source. Defaults to editable. */
    creatable?: boolean;
}
export interface RestSourceConfig {
    id: string;
    label: string;
    url?: string;
    endpoint?: string;
    searchUrl?: string;
    color?: string;
    enabled?: boolean;
    editable?: boolean;
    permissions?: Permissions;
    cacheMs?: number;
    display?: EventDisplay;
    /** Whether new events can be created in this source. Defaults to editable. */
    creatable?: boolean;
    baseUrl?: string;
    range?: {
        startParam?: string;
        endParam?: string;
        format?: "day" | "instant";
    };
    pagination?: {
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
    };
    params?: Record<string, string>;
    headers?: HeadersInit;
    credentials?: RequestCredentials;
    fetch?: typeof fetch;
    map?: (raw: unknown) => EventInput;
    searchParam?: string;
    fields?: EventFieldMap;
    itemsPath?: string;
}
export interface Dimension {
    id: string;
    label: string;
    field?: string;
    values?: Record<string, string>;
    get?: (event: CalendarEvent) => unknown;
}
export interface Appearance {
    theme?: "default" | "glass" | "none" | "octolo" | "octolo-primary" | "octolo-secondary";
    size?: "small" | "normal" | "large";
    colorScheme?: "auto" | "light" | "dark";
    radius?: string;
    borderWidth?: string;
    themeColor?: string;
    themeTextColor?: string;
    accentColor?: string;
    cellGap?: string;
    cells?: {
        radius?: string;
        borderWidth?: string;
    };
    events?: {
        radius?: string;
        borderWidth?: string;
    };
}
export interface OverlayContent {
    title: string;
    render: (container: HTMLElement, close: () => void) => void | (() => void);
}
export interface OverlayAdapter {
    open(content: OverlayContent, appearance: Appearance): () => void;
    destroy(): void;
}
export interface EventClickContext {
    event: CalendarEvent;
    originalEvent: Event;
    calendar: CalendarApi;
    can: (action: Permission) => boolean;
    open: (content: OverlayContent) => () => void;
    refresh: () => Promise<void>;
}
export interface MutationContext {
    event: CalendarEvent;
    patch?: Partial<CalendarEvent>;
    action: "edit" | "move" | "resize" | "delete";
    calendar: CalendarApi;
}
export interface CalendarConfig {
    sources?: Array<EventSource | RestSourceConfig>;
    events?: EventInput[];
    locale?: string;
    timeZone?: string;
    calendarSystem?: string;
    alternateCalendar?: string;
    date?: Day;
    view?: ViewName;
    weekStartsOn?: number;
    direction?: "auto" | "ltr" | "rtl";
    agendaDays?: number;
    appearance?: Appearance;
    dimensions?: Dimension[];
    groupBy?: string[];
    showFilters?: boolean;
    showToolbar?: boolean;
    showTools?: boolean;
    allowCreate?: boolean;
    autoRefreshMs?: number;
    search?: SearchConfig;
    overlay?: OverlayAdapter;
    hooks?: {
        onEventClick?: (ctx: EventClickContext) => boolean | void | Promise<boolean | void>;
        beforeMutation?: (ctx: MutationContext) => boolean | void | Promise<boolean | void>;
    };
    renderEvent?: (event: CalendarEvent) => HTMLElement;
}
export interface CalendarApi {
    ready: Promise<void>;
    refresh(): Promise<void>;
    destroy(): void;
    setDate(date: Day): Promise<void>;
    setView(view: ViewName): Promise<void>;
    setCalendarSystem(system: string): Promise<void>;
    setTimeZone(zone: string): Promise<void>;
    setLocale(locale: string): void;
    setWeekStartsOn(weekStartsOn: number): Promise<void>;
    setAgendaDays(agendaDays: number): Promise<void>;
    setAlternateCalendar(system: string | undefined): void;
    setSearch(search: string): void;
    setAppearance(appearance: Appearance): void;
    setSourceEnabled(id: string, enabled: boolean): Promise<void>;
    setGroupBy(order: string[]): void;
    setFilterLeaves(keys: readonly string[], enabled: boolean): void;
    clearFilters(): void;
    setEvents(events: EventInput[]): Promise<void>;
    navigate(delta: number): Promise<void>;
    goToVisibleEvent(delta: number): Promise<void>;
    goToday(): Promise<void>;
    getPage(query?: Partial<CalendarPageQuery>): CalendarPage;
    getEvents(): CalendarEvent[];
    getVisibleEvents(): CalendarEvent[];
    getState(): {
        date: Day;
        view: ViewName;
        calendarSystem: string;
        timeZone: string;
        locale: string;
        weekStartsOn: number;
        agendaDays: number;
        search: string;
        range: DayRange;
        days: Day[];
        groupBy: string[];
    };
    addEvent(sourceId: string, event: EventInput): Promise<CalendarEvent>;
    updateEvent(sourceId: string, id: string, patch: Partial<CalendarEvent>, action?: "edit" | "move" | "resize"): Promise<CalendarEvent>;
    removeEvent(sourceId: string, id: string): Promise<void>;
    open(content: OverlayContent): () => void;
    on(name: string, listener: (detail: unknown) => void): () => void;
}
