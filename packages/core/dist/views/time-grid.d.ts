import type { ViewContext } from "./types.ts";
/** Hour grid: timed events span their duration, overlaps share the day column. */
export declare function timeGridView(ctx: ViewContext): HTMLElement;
