import {
  addDays,
  assertDay,
  calendarSupported,
  daysIn,
  formatDay,
  monthGrid,
  shiftMonth,
  today,
} from "@octolo/js-calendar-temporal";
import type { Day } from "@octolo/js-calendar-temporal";
import { applyAppearance, applySurfaceColors } from "@octolo/js-ui";
import { createPopover } from "@octolo/js-overlay";
import {
  createField,
  type FieldInstance,
  type FormOptions,
} from "@octolo/js-dynamic-form";
export interface PickerAppearance {
  theme?:
    | "none"
    | "default"
    | "glass"
    | "octolo"
    | "octolo-primary"
    | "octolo-secondary";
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
const el = <K extends keyof HTMLElementTagNameMap>(
  tag: K,
  cls: string,
  text?: string,
): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};
function pickerFormOptions(appearance: PickerAppearance): FormOptions {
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
function paintPickerAppearance(
  root: HTMLElement,
  appearance: PickerAppearance,
) {
  applyAppearance(root, {
    ...appearance,
    theme: appearance.theme ?? "default",
    colorScheme: appearance.colorScheme ?? "auto",
    size: appearance.size ?? "normal",
    prefix: "jscp",
  });
  applySurfaceColors(
    root,
    { background: appearance.themeColor, color: appearance.themeTextColor },
    "jscp",
  );
}
function overlayFrom(appearance: PickerAppearance) {
  const borderWidth =
    appearance.borderWidth && /^\d+(\.\d+)?px$/.test(appearance.borderWidth)
      ? parseFloat(appearance.borderWidth)
      : undefined;
  return {
    theme: appearance.theme,
    size: appearance.size,
    colorScheme: appearance.colorScheme,
    radius: appearance.radius,
    itemStyle: {
      background: appearance.themeColor,
      color: appearance.themeTextColor,
      ...(borderWidth !== undefined ? { borderWidth } : {}),
    },
  };
}
export function createPickerTrigger(
  host: HTMLElement,
  appearance: PickerAppearance,
  label: string,
  value = label,
): { element: HTMLElement; destroy(): void } {
  const field = mountButton(
    host,
    appearance,
    "picker-trigger",
    label,
    value,
    () => undefined,
  );
  if (field.control) field.control.classList.add("jsc-picker-trigger");
  const addedHostClass = !host.classList.contains("jsc-picker-trigger-host");
  host.classList.add("jsc-picker-trigger-host");
  paintPickerAppearance(host, appearance);
  return {
    element: field.control ?? field.element,
    destroy: () => {
      field.destroy();
      if (addedHostClass) host.classList.remove("jsc-picker-trigger-host");
    },
  };
}
function mountButton(
  host: HTMLElement,
  appearance: PickerAppearance,
  name: string,
  label: string,
  value: string,
  onClick: () => void,
): FieldInstance {
  const field = createField(
    {
      type: "field",
      inputType: "button",
      name,
      label,
      hideLabel: true,
      value,
    },
    pickerFormOptions(appearance),
  );
  field.mount(host);
  field.control?.setAttribute("aria-label", label);
  field.control?.addEventListener("click", onClick);
  return field;
}
function makePicker<T extends Day | RangeValue>(
  container: HTMLElement,
  options: PickerOptions<T>,
  range: boolean,
): Picker<T> {
  const locale = options.locale ?? "fr-FR",
    system = options.calendarSystem ?? "gregory",
    week = options.weekStartsOn ?? 1;
  let value = options.value,
    anchor =
      options.date ??
      (typeof value === "string" ? value : value?.start) ??
      today(),
    pending: Day | undefined,
    destroyed = false,
    controls: FieldInstance[] = [];
  assertDay(anchor);
  if (
    !calendarSupported(system) ||
    (options.alternateCalendar && !calendarSupported(options.alternateCalendar))
  )
    throw new RangeError("Unsupported calendar system");
  if (!Number.isInteger(week) || week < 0 || week > 6)
    throw new RangeError("Invalid week start");
  if (options.min) assertDay(options.min);
  if (options.max) assertDay(options.max);
  if (options.min && options.max && options.min > options.max)
    throw new RangeError("min > max");
  const root = el("div", "jsc-picker");
  const appearance = options.appearance ?? {};
  paintPickerAppearance(root, appearance);
  container.append(root);
  const disabled = (day: Day) =>
    !!(
      (options.min && day < options.min) ||
      (options.max && day > options.max) ||
      options.isDisabled?.(day)
    );
  const validate = (next: T | undefined) => {
    if (!next) return;
    if (range) {
      if (typeof next === "string") throw new TypeError("Expected range");
      assertDay(next.start);
      assertDay(next.end);
      if (
        next.end < next.start ||
        daysIn({ start: next.start, end: addDays(next.end, 1) }, 366).some(
          disabled,
        )
      )
        throw new RangeError("Invalid selection");
    } else {
      assertDay(next);
      if (disabled(next)) throw new RangeError("Date unavailable");
    }
  };
  const pick = (day: Day) => {
    if (disabled(day)) return;
    if (!range) {
      value = day as T;
      options.onChange?.(value);
    } else if (!pending) {
      pending = day;
    } else {
      const next = {
        start: day < pending ? day : pending,
        end: day > pending ? day : pending,
      };
      try {
        validate(next as T);
        value = next as T;
        pending = undefined;
        options.onChange?.(value);
      } catch {
        pending = day;
      }
    }
    render();
  };
  function render() {
    if (destroyed) return;
    for (const control of controls) control.destroy();
    controls = [];
    const m = monthGrid(anchor, system, week, locale);
    const heading = el("div", "jsc-picker-heading");
    controls.push(
      mountButton(
        heading,
        appearance,
        "prev-month",
        "Mois précédent",
        "‹",
        () => {
          anchor = shiftMonth(anchor, -1, system);
          render();
        },
      ),
    );
    heading.append(el("strong", "", m.label));
    controls.push(
      mountButton(
        heading,
        appearance,
        "next-month",
        "Mois suivant",
        "›",
        () => {
          anchor = shiftMonth(anchor, 1, system);
          render();
        },
      ),
    );
    const grid = el("div", "jsc-picker-grid");
    const dates = daysIn(m.visible);
    for (const d of dates.slice(0, 7))
      grid.append(
        el(
          "span",
          "jsc-picker-weekday",
          formatDay(d, locale, "gregory", { weekday: "short" }),
        ),
      );
    for (const day of dates) {
      const b = el(
        "button",
        "jsc-picker-day",
        formatDay(day, locale, system, { day: "numeric" }),
      );
      b.type = "button";
      b.disabled = disabled(day);
      b.dataset.outside = String(day < m.start || day >= m.end);
      const selected =
        day === pending ||
        (typeof value === "string"
          ? value === day
          : !!value && day >= value.start && day <= value.end);
      b.setAttribute("aria-pressed", String(selected));
      b.setAttribute("aria-label", formatDay(day, locale, system));
      b.dataset.day = day;
      if (options.alternateCalendar)
        b.append(
          el(
            "small",
            "",
            formatDay(day, locale, options.alternateCalendar, {
              day: "numeric",
            }),
          ),
        );
      b.onclick = () => pick(day);
      grid.append(b);
    }
    const hint = el(
      "div",
      "jsc-picker-hint",
      range
        ? pending
          ? "Sélectionner la fin"
          : typeof value === "object"
            ? `${value.start} → ${value.end}`
            : "Sélectionner une période"
        : typeof value === "string"
          ? value
          : "Sélectionner une date",
    );
    hint.setAttribute("aria-live", "polite");
    root.replaceChildren(heading, grid, hint);
  }
  try {
    validate(value);
    render();
  } catch (error) {
    root.remove();
    throw error;
  }
  return {
    element: root,
    getValue: () => value,
    setValue(next) {
      validate(next);
      value = next;
      pending = undefined;
      if (next) anchor = typeof next === "string" ? next : next.start;
      render();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      for (const control of controls) control.destroy();
      controls = [];
      root.remove();
    },
  };
}
export function createDatePicker(
  container: HTMLElement,
  options: PickerOptions<Day> = {},
): Picker<Day> {
  return makePicker(container, options, false);
}
export function createDateRangePicker(
  container: HTMLElement,
  options: PickerOptions<RangeValue> = {},
): Picker<RangeValue> {
  return makePicker(container, options, true);
}
function createPickerPopover<T extends Day | RangeValue>(
  trigger: HTMLElement,
  options: PickerOptions<T>,
  range: boolean,
  label: string,
): Picker<T> & { open(): void; close(): void } {
  let popover: ReturnType<typeof createPopover>;
  const picker = makePicker(
    trigger.ownerDocument.createElement("div"),
    {
      ...options,
      onChange: (value) => {
        options.onChange?.(value);
        popover.close();
      },
    },
    range,
  );
  popover = createPopover(trigger, picker.element, {
    label,
    ...overlayFrom(options.appearance ?? {}),
  });
  return {
    ...picker,
    open: () => popover.open(),
    close: () => popover.close(),
    destroy() {
      popover.destroy();
      picker.destroy();
    },
  };
}
export function createDatePopover(
  trigger: HTMLElement,
  options: PickerOptions<Day> = {},
): Picker<Day> & { open(): void; close(): void } {
  return createPickerPopover(trigger, options, false, "Sélectionner une date");
}
export function createDateRangePopover(
  trigger: HTMLElement,
  options: PickerOptions<RangeValue> = {},
): Picker<RangeValue> & { open(): void; close(): void } {
  return createPickerPopover(
    trigger,
    options,
    true,
    "Sélectionner une période",
  );
}
/** An opt-in bridge for a native date control, including js-dynamic-form's widget mount context. */
export function mountDateField(
  input: HTMLInputElement,
  options: PickerOptions<Day> = {},
  host: HTMLElement = input.parentElement!,
): () => void {
  if (input.type !== "date" || !host)
    throw new TypeError("Expected mounted input[type=date]");
  const triggerHost = el("span", "jsc-picker-trigger-host");
  const triggerControl = createPickerTrigger(
    triggerHost,
    options.appearance ?? {},
    "Choisir une date",
    "▦",
  );
  const trigger = triggerControl.element;
  if (trigger instanceof HTMLInputElement)
    trigger.disabled = input.disabled || input.readOnly;
  host.append(triggerHost);
  const picker = createDatePopover(trigger, {
    ...options,
    value: input.value || undefined,
    min: options.min ?? (input.min || undefined),
    max: options.max ?? (input.max || undefined),
    onChange(value) {
      if (input.disabled || input.readOnly) return;
      input.value = value;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      options.onChange?.(value);
    },
  });
  const sync = () => {
    try {
      picker.setValue(input.value || undefined);
    } catch {
      /* invalid native date remains under native validation */
    }
  };
  input.addEventListener("change", sync);
  return () => {
    input.removeEventListener("change", sync);
    picker.destroy();
    triggerControl.destroy();
    triggerHost.remove();
  };
}
