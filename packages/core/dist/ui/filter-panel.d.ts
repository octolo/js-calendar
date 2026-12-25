import type { FormConfig } from "@octolo/js-dynamic-form";
import type { FilterEngine } from "../filter/engine.ts";
import type { SourceStore } from "../state/source-store.ts";
import type { CalendarEvent } from "../model/types.ts";
export declare function formatSyncTime(at: number, locale: string): string;
export declare function sourceForm(store: SourceStore, locale?: string): FormConfig;
export declare function filterForm(engine: FilterEngine, events: CalendarEvent[]): FormConfig;
export declare function filterLeafKeys(engine: FilterEngine, events: CalendarEvent[]): string[];
