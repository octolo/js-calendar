import type { Day, DayRange } from "@octolo/js-calendar-temporal";
import type { Appearance, CalendarEvent, ViewName } from "../model/types.ts";
import type { FieldBag } from "../ui/fields.ts";
export interface ViewContext {
    date: Day;
    range: DayRange;
    view: ViewName;
    calendarSystem: string;
    alternateCalendar?: string;
    locale: string;
    timeZone: string;
    weekStartsOn: number;
    events: CalendarEvent[];
    maxAgendaDays: number;
    appearance: Appearance;
    fields: FieldBag;
    canMove: (event: CalendarEvent) => boolean;
    eventColor: (event: CalendarEvent) => string;
    canCreate: boolean;
    renderEvent?: (event: CalendarEvent) => HTMLElement;
    onEvent: (event: CalendarEvent, original: Event) => void;
    onCreate: (day: Day) => void;
    onMove: (key: string, day: Day) => void;
    onMore: () => void;
    onOpenDay: (day: Day) => void;
    onOpenWeek: (day: Day) => void;
    onOpenMonth: (day: Day) => void;
}
