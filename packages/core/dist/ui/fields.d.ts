import { type FieldConfig, type FieldInstance, type FieldService, type FormOptions } from "@octolo/js-dynamic-form";
import type { Appearance } from "../model/types.ts";
export declare function formOptions(appearance: Appearance): FormOptions;
export declare class FieldBag {
    #private;
    mount(host: HTMLElement, field: FieldConfig, appearance: Appearance, focus?: string): FieldInstance;
    onCleanup(cleanup: () => void): void;
    destroy(): void;
}
export declare function buttonField(bag: FieldBag, host: HTMLElement, appearance: Appearance, options: {
    name: string;
    label: string;
    value?: string;
    className?: string;
    disabled?: boolean;
    pressed?: boolean;
    services?: FieldService[];
    onClick: () => void;
}): FieldInstance;
