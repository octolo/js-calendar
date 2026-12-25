import type { CalendarEvent, Dimension } from "../model/types.ts";
import { eventKey, readField } from "../model/events.ts";
const MISSING = "\u0000missing";
type Pair = [string, string];
export interface FilterNode {
  id: string;
  label: string;
  leaves: string[];
  eventIds: Set<string>;
  children: Map<string, FilterNode>;
}
function keysFor(event: CalendarEvent, dim: Dimension): string[] {
  const raw = dim.get ? dim.get(event) : readField(event, dim.field ?? dim.id);
  const values = (Array.isArray(raw) ? raw : [raw])
    .filter((v) => v !== null && v !== undefined && v !== "")
    .map(String);
  return values.length ? [...new Set(values)] : [MISSING];
}
function leafKey(pairs: Pair[]): string {
  return JSON.stringify([...pairs].sort(([a], [b]) => a.localeCompare(b)));
}
export class FilterEngine {
  readonly dimensions: Map<string, Dimension>;
  #order: string[];
  #excluded = new Set<string>();
  constructor(dimensions: Dimension[] = [], order?: string[]) {
    this.dimensions = new Map(dimensions.map((d) => [d.id, d]));
    if (this.dimensions.size !== dimensions.length)
      throw new Error("Duplicate dimension id");
    this.#order = dimensions.map((d) => d.id);
    if (order) this.setOrder(order);
  }
  get order() {
    return [...this.#order];
  }
  setOrder(order: string[]) {
    if (
      order.length !== this.dimensions.size ||
      new Set(order).size !== order.length ||
      order.some((x) => !this.dimensions.has(x))
    )
      throw new Error("groupBy must be a permutation of all dimensions");
    this.#order = [...order];
  }
  combinations(event: CalendarEvent): Pair[][] {
    let combos: Pair[][] = [[]];
    for (const id of this.#order) {
      const values = keysFor(event, this.dimensions.get(id)!);
      if (combos.length * values.length > 4096)
        throw new RangeError("Too many filter combinations on one event");
      combos = combos.flatMap((group) =>
        values.map((v) => [...group, [id, v] as Pair]),
      );
    }
    return combos;
  }
  matches(event: CalendarEvent) {
    return this.combinations(event).some(
      (c) => !this.#excluded.has(leafKey(c)),
    );
  }
  isEnabled(key: string) {
    return !this.#excluded.has(key);
  }
  setLeaves(keys: readonly string[], enabled: boolean) {
    for (const key of keys)
      enabled ? this.#excluded.delete(key) : this.#excluded.add(key);
  }
  clear() {
    this.#excluded.clear();
  }
  getExcluded() {
    return [...this.#excluded];
  }
  tree(events: CalendarEvent[]): FilterNode[] {
    const root = new Map<string, FilterNode>();
    for (const event of events) {
      for (const pairs of this.combinations(event)) {
        const leaf = leafKey(pairs);
        let nodes = root;
        for (const [id, value] of pairs) {
          const key = JSON.stringify([id, value]);
          let node = nodes.get(key);
          if (!node) {
            const d = this.dimensions.get(id)!;
            node = {
              id: key,
              label:
                value === MISSING
                  ? "Non renseigné"
                  : (d.values?.[value] ?? value),
              leaves: [],
              eventIds: new Set(),
              children: new Map(),
            };
            nodes.set(key, node);
          }
          if (!node.leaves.includes(leaf)) node.leaves.push(leaf);
          node.eventIds.add(eventKey(event));
          nodes = node.children;
        }
      }
    }
    return [...root.values()].sort((a, b) => a.label.localeCompare(b.label));
  }
}
