// packages/pickers/src/index.ts
import {
  addDays,
  assertDay,
  calendarSupported,
  daysIn,
  formatDay,
  monthGrid,
  shiftMonth,
  today
} from "@octolo/js-calendar-temporal";
import { applyAppearance, applySurfaceColors } from "@octolo/js-ui";
import { createPopover } from "@octolo/js-overlay";
import {
  createField
} from "@octolo/js-dynamic-form";
var el = (tag, cls, text) => {
  const node = document.createElement(tag);
  node.className = cls;
  if (text !== void 0) node.textContent = text;
  return node;
};
function pickerFormOptions(appearance) {
  return {
    theme: appearance.theme ?? "default",
    size: appearance.size ?? "normal",
    colorScheme: appearance.colorScheme ?? "auto",
    radius: appearance.radius,
    borderWidth: appearance.borderWidth,
    themeColor: appearance.themeColor,
    themeTextColor: appearance.themeTextColor
  };
}
function paintPickerAppearance(root, appearance) {
  applyAppearance(root, {
    ...appearance,
    theme: appearance.theme ?? "default",
    colorScheme: appearance.colorScheme ?? "auto",
    size: appearance.size ?? "normal",
    prefix: "jscp"
  });
  applySurfaceColors(
    root,
    { background: appearance.themeColor, color: appearance.themeTextColor },
    "jscp"
  );
}
function overlayFrom(appearance) {
  const borderWidth = appearance.borderWidth && /^\d+(\.\d+)?px$/.test(appearance.borderWidth) ? parseFloat(appearance.borderWidth) : void 0;
  return {
    theme: appearance.theme,
    size: appearance.size,
    colorScheme: appearance.colorScheme,
    radius: appearance.radius,
    itemStyle: {
      background: appearance.themeColor,
      color: appearance.themeTextColor,
      ...borderWidth !== void 0 ? { borderWidth } : {}
    }
  };
}
function createPickerTrigger(host, appearance, label, value = label) {
  const field = mountButton(
    host,
    appearance,
    "picker-trigger",
    label,
    value,
    () => void 0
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
    }
  };
}
function mountButton(host, appearance, name, label, value, onClick) {
  const field = createField(
    {
      type: "field",
      inputType: "button",
      name,
      label,
      hideLabel: true,
      value
    },
    pickerFormOptions(appearance)
  );
  field.mount(host);
  field.control?.setAttribute("aria-label", label);
  field.control?.addEventListener("click", onClick);
  return field;
}
function makePicker(container, options, range) {
  const locale = options.locale ?? "fr-FR", system = options.calendarSystem ?? "gregory", week = options.weekStartsOn ?? 1;
  let value = options.value, anchor = options.date ?? (typeof value === "string" ? value : value?.start) ?? today(), pending, destroyed = false, controls = [];
  assertDay(anchor);
  if (!calendarSupported(system) || options.alternateCalendar && !calendarSupported(options.alternateCalendar))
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
  const disabled = (day) => !!(options.min && day < options.min || options.max && day > options.max || options.isDisabled?.(day));
  const validate = (next) => {
    if (!next) return;
    if (range) {
      if (typeof next === "string") throw new TypeError("Expected range");
      assertDay(next.start);
      assertDay(next.end);
      if (next.end < next.start || daysIn({ start: next.start, end: addDays(next.end, 1) }, 366).some(
        disabled
      ))
        throw new RangeError("Invalid selection");
    } else {
      assertDay(next);
      if (disabled(next)) throw new RangeError("Date unavailable");
    }
  };
  const pick = (day) => {
    if (disabled(day)) return;
    if (!range) {
      value = day;
      options.onChange?.(value);
    } else if (!pending) {
      pending = day;
    } else {
      const next = {
        start: day < pending ? day : pending,
        end: day > pending ? day : pending
      };
      try {
        validate(next);
        value = next;
        pending = void 0;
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
        "Mois pr\xE9c\xE9dent",
        "\u2039",
        () => {
          anchor = shiftMonth(anchor, -1, system);
          render();
        }
      )
    );
    heading.append(el("strong", "", m.label));
    controls.push(
      mountButton(
        heading,
        appearance,
        "next-month",
        "Mois suivant",
        "\u203A",
        () => {
          anchor = shiftMonth(anchor, 1, system);
          render();
        }
      )
    );
    const grid = el("div", "jsc-picker-grid");
    const dates = daysIn(m.visible);
    for (const d of dates.slice(0, 7))
      grid.append(
        el(
          "span",
          "jsc-picker-weekday",
          formatDay(d, locale, "gregory", { weekday: "short" })
        )
      );
    for (const day of dates) {
      const b = el(
        "button",
        "jsc-picker-day",
        formatDay(day, locale, system, { day: "numeric" })
      );
      b.type = "button";
      b.disabled = disabled(day);
      b.dataset.outside = String(day < m.start || day >= m.end);
      const selected = day === pending || (typeof value === "string" ? value === day : !!value && day >= value.start && day <= value.end);
      b.setAttribute("aria-pressed", String(selected));
      b.setAttribute("aria-label", formatDay(day, locale, system));
      b.dataset.day = day;
      if (options.alternateCalendar)
        b.append(
          el(
            "small",
            "",
            formatDay(day, locale, options.alternateCalendar, {
              day: "numeric"
            })
          )
        );
      b.onclick = () => pick(day);
      grid.append(b);
    }
    const hint = el(
      "div",
      "jsc-picker-hint",
      range ? pending ? "S\xE9lectionner la fin" : typeof value === "object" ? `${value.start} \u2192 ${value.end}` : "S\xE9lectionner une p\xE9riode" : typeof value === "string" ? value : "S\xE9lectionner une date"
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
      pending = void 0;
      if (next) anchor = typeof next === "string" ? next : next.start;
      render();
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      for (const control of controls) control.destroy();
      controls = [];
      root.remove();
    }
  };
}
function createDatePicker(container, options = {}) {
  return makePicker(container, options, false);
}
function createDateRangePicker(container, options = {}) {
  return makePicker(container, options, true);
}
function createPickerPopover(trigger, options, range, label) {
  let popover;
  const picker = makePicker(
    trigger.ownerDocument.createElement("div"),
    {
      ...options,
      onChange: (value) => {
        options.onChange?.(value);
        popover.close();
      }
    },
    range
  );
  popover = createPopover(trigger, picker.element, {
    label,
    ...overlayFrom(options.appearance ?? {})
  });
  return {
    ...picker,
    open: () => popover.open(),
    close: () => popover.close(),
    destroy() {
      popover.destroy();
      picker.destroy();
    }
  };
}
function createDatePopover(trigger, options = {}) {
  return createPickerPopover(trigger, options, false, "S\xE9lectionner une date");
}
function createDateRangePopover(trigger, options = {}) {
  return createPickerPopover(
    trigger,
    options,
    true,
    "S\xE9lectionner une p\xE9riode"
  );
}
function mountDateField(input, options = {}, host = input.parentElement) {
  if (input.type !== "date" || !host)
    throw new TypeError("Expected mounted input[type=date]");
  const triggerHost = el("span", "jsc-picker-trigger-host");
  const triggerControl = createPickerTrigger(
    triggerHost,
    options.appearance ?? {},
    "Choisir une date",
    "\u25A6"
  );
  const trigger = triggerControl.element;
  if (trigger instanceof HTMLInputElement)
    trigger.disabled = input.disabled || input.readOnly;
  host.append(triggerHost);
  const picker = createDatePopover(trigger, {
    ...options,
    value: input.value || void 0,
    min: options.min ?? (input.min || void 0),
    max: options.max ?? (input.max || void 0),
    onChange(value) {
      if (input.disabled || input.readOnly) return;
      input.value = value;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      options.onChange?.(value);
    }
  });
  const sync = () => {
    try {
      picker.setValue(input.value || void 0);
    } catch {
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
export {
  createDatePicker,
  createDatePopover,
  createDateRangePicker,
  createDateRangePopover,
  createPickerTrigger,
  mountDateField
};
