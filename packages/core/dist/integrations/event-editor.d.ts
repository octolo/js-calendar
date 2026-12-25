import type { CalendarEvent, EventInput, Appearance, Permission, OverlayContent } from "../model/types.ts";
interface EditorSource {
    id: string;
    label: string;
}
interface EditorOptions {
    event?: CalendarEvent;
    day: string;
    zone: string;
    locale: string;
    calendarSystem: string;
    appearance: Appearance;
    sources?: readonly EditorSource[];
    can: (permission: Permission) => boolean;
    onSave: (input: EventInput) => Promise<unknown>;
    onDelete?: () => Promise<void>;
}
export declare function eventEditor(o: EditorOptions): OverlayContent;
export {};
