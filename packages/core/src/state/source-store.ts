import {
  cloneEventData,
  overlaps,
  normalizeEvent,
  sortEvents,
  eventKey,
  canEvent,
} from "../model/events.ts";
import type {
  CalendarEvent,
  EventInput,
  EventSource,
  EventQuery,
} from "../model/types.ts";
export type SourceStatus = "idle" | "loading" | "ready" | "error" | "disabled";
export interface SourceState {
  source: EventSource;
  enabled: boolean;
  status: SourceStatus;
  error?: string;
  events: CalendarEvent[];
  lastLoaded?: number;
  cache: Map<string, { events: CalendarEvent[]; at: number }>;
}
export class SourceStore {
  readonly states: Map<string, SourceState>;
  #controller?: AbortController;
  #peek?: AbortController;
  #generation = 0;
  constructor(sources: EventSource[]) {
    this.states = new Map(
      sources.map((source) => [
        source.id,
        {
          source,
          enabled: source.enabled !== false,
          status: source.enabled === false ? "disabled" : "idle",
          events: [],
          cache: new Map(),
        },
      ]),
    );
    if (this.states.size !== sources.length || sources.some((s) => !s.id))
      throw new Error("Source ids must be nonempty and unique");
    if (
      sources.some(
        (source) =>
          source.display !== undefined &&
          source.display !== "event" &&
          source.display !== "info",
      )
    )
      throw new TypeError("display must be event or info");
  }
  invalidate(id?: string) {
    for (const state of this.states.values())
      if (!id || state.source.id === id) state.cache.clear();
  }
  abort() {
    this.#generation++;
    this.#controller?.abort();
    this.#peek?.abort();
  }
  #abortLoad() {
    this.#generation++;
    this.#controller?.abort();
  }
  async peek(query: EventQuery): Promise<CalendarEvent[]> {
    this.#peek?.abort();
    const controller = (this.#peek = new AbortController());
    const key = JSON.stringify([
      query.start,
      query.end,
      query.timeZone,
      query.search ?? "",
      query.searchParam ?? "",
    ]);
    const batches = await Promise.all(
      [...this.states.values()].map(async (state) => {
        if (!state.enabled) return [];
        const cache = state.cache.get(key),
          ttl = state.source.cacheMs ?? 30000;
        if (cache && Date.now() - cache.at < ttl) return cache.events;
        try {
          const events = await this.#read(state, query, controller.signal);
          if (controller.signal.aborted)
            throw new DOMException("Aborted", "AbortError");
          state.cache.set(key, { events, at: Date.now() });
          if (state.cache.size > 12)
            state.cache.delete(state.cache.keys().next().value!);
          return events;
        } catch (error) {
          if (controller.signal.aborted) throw error;
          return [];
        }
      }),
    );
    if (controller.signal.aborted)
      throw new DOMException("Aborted", "AbortError");
    return [...this.states.values()]
      .flatMap((state, index) =>
        state.enabled
          ? (batches[index] ?? []).filter(
              (event) =>
                canEvent(state.source, event, "view") &&
                overlaps(event, query, query.timeZone, {
                  start: query.instantStart,
                  end: query.instantEnd,
                }),
            )
          : [],
      )
      .sort(sortEvents);
  }
  async #read(
    state: SourceState,
    query: EventQuery,
    signal: AbortSignal,
  ): Promise<CalendarEvent[]> {
    const input = await state.source.provider.list({ ...query, signal });
    if (!Array.isArray(input))
      throw new TypeError("Provider must return an array");
    const dedup = new Map<string, CalendarEvent>();
    for (const raw of input) {
      const event = normalizeEvent(
        cloneEventData(raw as EventInput),
        state.source.id,
      );
      if (event.display === undefined && state.source.display)
        event.display = state.source.display;
      dedup.set(eventKey(event), event);
    }
    return [...dedup.values()].filter((event) =>
      overlaps(event, query, query.timeZone, {
        start: query.instantStart,
        end: query.instantEnd,
      }),
    );
  }
  all(query: EventQuery): CalendarEvent[] {
    return [...this.states.values()]
      .filter((s) => s.enabled)
      .flatMap((s) =>
        s.events.filter(
          (e) =>
            canEvent(s.source, e, "view") &&
            overlaps(e, query, query.timeZone, {
              start: query.instantStart,
              end: query.instantEnd,
            }),
        ),
      )
      .sort(sortEvents);
  }
  async load(query: EventQuery, notify: () => void, force = false) {
    this.#abortLoad();
    const generation = this.#generation,
      controller = (this.#controller = new AbortController());
    const key = JSON.stringify([
      query.start,
      query.end,
      query.timeZone,
      query.search ?? "",
      query.searchParam ?? "",
    ]);
    await Promise.all(
      [...this.states.values()].map(async (state) => {
        if (!state.enabled) {
          state.status = "disabled";
          return;
        }
        const cache = state.cache.get(key),
          ttl = state.source.cacheMs ?? 30000;
        if (!force && cache && Date.now() - cache.at < ttl) {
          state.events = cache.events;
          state.status = "ready";
          state.error = undefined;
          return;
        }
        state.events = cache?.events ?? [];
        state.status = "loading";
        state.error = undefined;
        notify();
        try {
          const events = await this.#read(state, query, controller.signal);
          if (controller.signal.aborted || generation !== this.#generation)
            return;
          state.events = events;
          state.status = "ready";
          state.lastLoaded = Date.now();
          state.cache.set(key, { events: state.events, at: state.lastLoaded });
          if (state.cache.size > 12)
            state.cache.delete(state.cache.keys().next().value!);
        } catch (error) {
          if (controller.signal.aborted || generation !== this.#generation)
            return;
          state.status = "error";
          state.error = error instanceof Error ? error.message : String(error);
        }
        if (generation === this.#generation) notify();
      }),
    );
    if (generation === this.#generation) notify();
  }
}
