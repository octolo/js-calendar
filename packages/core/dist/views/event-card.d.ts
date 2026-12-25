import type { CalendarEvent } from "../model/types.ts";
import type { ViewContext } from "./types.ts";
export declare function eventCard(event: CalendarEvent, ctx: ViewContext, mode?: "compact" | "detail"): HTMLButtonElement;
export declare function bindDrop(node: HTMLElement, day: string, ctx: ViewContext): void;
