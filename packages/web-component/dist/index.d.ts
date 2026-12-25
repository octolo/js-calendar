import type { Calendar, CalendarConfig, EventInput } from "@octolo/js-calendar";
import type { PickerOptions, RangeValue } from "@octolo/js-calendar-pickers";
export declare class JsCalendarElement extends HTMLElement {
    #private;
    static get observedAttributes(): string[];
    get calendar(): Calendar | undefined;
    get config(): CalendarConfig;
    set config(config: CalendarConfig);
    get events(): EventInput[] | undefined;
    set events(events: EventInput[] | undefined);
    connectedCallback(): void;
    disconnectedCallback(): void;
    attributeChangedCallback(): void;
}
export declare class JsDatePickerElement extends HTMLElement {
    #private;
    static get observedAttributes(): string[];
    get config(): PickerOptions<string>;
    set config(value: PickerOptions<string>);
    get value(): string | undefined;
    set value(value: string | undefined);
    connectedCallback(): void;
    disconnectedCallback(): void;
    attributeChangedCallback(): void;
}
export declare class JsDateRangePickerElement extends HTMLElement {
    #private;
    static get observedAttributes(): string[];
    get config(): PickerOptions<RangeValue>;
    set config(v: PickerOptions<RangeValue>);
    connectedCallback(): void;
    disconnectedCallback(): void;
    attributeChangedCallback(): void;
}
export declare function registerCalendarElements(): void;
