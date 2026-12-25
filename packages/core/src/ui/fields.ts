import {
  createField,
  type FieldConfig,
  type FieldInstance,
  type FieldService,
  type FormOptions,
} from "@octolo/js-dynamic-form";
import type { Appearance } from "../model/types.ts";
import { focusKey } from "./dom.ts";

export function formOptions(appearance: Appearance): FormOptions {
  return {
    theme: appearance.theme ?? "default",
    size: appearance.size ?? "normal",
    colorScheme: appearance.colorScheme ?? "auto",
    radius: appearance.radius,
    borderWidth: appearance.borderWidth,
    themeColor: appearance.themeColor,
    themeTextColor: appearance.themeTextColor,
  };
}

export class FieldBag {
  #items: FieldInstance[] = [];
  #cleanups: Array<() => void> = [];
  mount(
    host: HTMLElement,
    field: FieldConfig,
    appearance: Appearance,
    focus?: string,
  ): FieldInstance {
    const instance = createField(field, formOptions(appearance));
    instance.mount(host);
    if (focus && instance.control) focusKey(instance.control, focus);
    this.#items.push(instance);
    return instance;
  }
  onCleanup(cleanup: () => void) {
    this.#cleanups.push(cleanup);
  }
  destroy() {
    for (const cleanup of this.#cleanups.splice(0)) cleanup();
    for (const item of this.#items.splice(0)) item.destroy();
  }
}

export function buttonField(
  bag: FieldBag,
  host: HTMLElement,
  appearance: Appearance,
  options: {
    name: string;
    label: string;
    value?: string;
    className?: string;
    disabled?: boolean;
    pressed?: boolean;
    services?: FieldService[];
    onClick: () => void;
  },
): FieldInstance {
  const field = bag.mount(
    host,
    {
      type: "field",
      inputType: "button",
      name: options.name,
      label: options.label,
      hideLabel: true,
      value: options.value ?? options.label,
      disabled: options.disabled,
      services: options.services,
    },
    appearance,
    options.name,
  );
  const control = field.control;
  if (control) {
    control.setAttribute("aria-label", options.label);
    if (options.pressed !== undefined)
      control.setAttribute("aria-pressed", String(options.pressed));
    if (options.className)
      control.classList.add(...options.className.split(/\s+/));
    control.addEventListener("click", options.onClick);
  }
  return field;
}
