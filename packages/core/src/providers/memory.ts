import type {
  EventInput,
  EventProvider,
  CalendarEvent,
  EventQuery,
} from "../model/types.ts";
import { normalizeEvent, overlaps, cloneEventData } from "../model/events.ts";
export class MemoryEventProvider implements EventProvider {
  #events = new Map<string, EventInput>();
  constructor(events: readonly EventInput[] = []) {
    this.replace(events);
  }
  replace(events: readonly EventInput[]) {
    const next = new Map<string, EventInput>();
    for (const e of events) {
      const n = normalizeEvent(e, "memory");
      if (next.has(n.id)) throw new Error(`Duplicate id: ${n.id}`);
      next.set(n.id, cloneEventData(e));
    }
    this.#events = next;
  }
  list(query: EventQuery) {
    return [...this.#events.values()]
      .filter((e) =>
        overlaps(normalizeEvent(e, "memory"), query, query.timeZone, {
          start: query.instantStart,
          end: query.instantEnd,
        }),
      )
      .map((e) => cloneEventData(e));
  }
  create(event: EventInput) {
    const n = normalizeEvent(event, "memory");
    if (this.#events.has(n.id)) throw new Error("Duplicate id");
    this.#events.set(n.id, cloneEventData(event));
    return cloneEventData(event);
  }
  update(id: string, patch: Partial<CalendarEvent>) {
    const previous = this.#events.get(id);
    if (!previous) throw new Error("Unknown event");
    const next = { ...previous, ...patch, id } as EventInput;
    normalizeEvent(next, "memory");
    this.#events.set(id, cloneEventData(next));
    return cloneEventData(next);
  }
  remove(id: string) {
    if (!this.#events.delete(id)) throw new Error("Unknown event");
  }
}
