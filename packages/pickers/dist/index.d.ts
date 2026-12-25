import type { Day } from "@octolo/js-calendar-temporal";
export interface PickerAppearance {
    theme?: "none" | "default" | "glass" | "octolo" | "octolo-primary" | "octolo-secondary";
    size?: "small" | "normal" | "large";
    colorScheme?: "auto" | "light" | "dark";
    radius?: string;
    borderWidth?: string;
    themeColor?: string;
    themeTextColor?: string;
}
export interface RangeValue {
    start: Day;
    end: Day;
}
export interface PickerOptions<T> {
    value?: T;
    date?: Day;
    locale?: string;
    calendarSystem?: string;
    alternateCalendar?: string;
    weekStartsOn?: number;
    min?: Day;
    max?: Day;
    isDisabled?: (day: Day) => boolean;
    appearance?: PickerAppearance;
    popover?: boolean;
    onChange?: (value: T) => void;
}
export interface Picker<T> {
    element: HTMLElement;
    getValue(): T | undefined;
    setValue(value: T | undefined): void;
    destroy(): void;
}
export declare function createPickerTrigger(host: HTMLElement, appearance: PickerAppearance, label: string, value?: string): {
    element: HTMLElement;
    destroy(): void;
};
export declare function createDatePicker(container: HTMLElement, options?: PickerOptions<Day>): Picker<Day>;
export declare function createDateRangePicker(container: HTMLElement, options?: PickerOptions<RangeValue>): Picker<RangeValue>;
export declare function createDatePopover(trigger: HTMLElement, options?: PickerOptions<Day>): Picker<Day> & {
    open(): void;
    close(): void;
};
export declare function createDateRangePopover(trigger: HTMLElement, options?: PickerOptions<RangeValue>): Picker<RangeValue> & {
    open(): void;
    close(): void;
};
/** An opt-in bridge for a native date control, including js-dynamic-form's widget mount context. */
export declare function mountDateField(input: HTMLInputElement, options?: PickerOptions<Day>, host?: HTMLElement): () => void;
