import type { CalendarEvent, Dimension } from "../model/types.ts";
type Pair = [string, string];
export interface FilterNode {
    id: string;
    label: string;
    leaves: string[];
    eventIds: Set<string>;
    children: Map<string, FilterNode>;
}
export declare class FilterEngine {
    #private;
    readonly dimensions: Map<string, Dimension>;
    constructor(dimensions?: Dimension[], order?: string[]);
    get order(): string[];
    setOrder(order: string[]): void;
    combinations(event: CalendarEvent): Pair[][];
    matches(event: CalendarEvent): boolean;
    isEnabled(key: string): boolean;
    setLeaves(keys: readonly string[], enabled: boolean): void;
    clear(): void;
    getExcluded(): string[];
    tree(events: CalendarEvent[]): FilterNode[];
}
export {};
