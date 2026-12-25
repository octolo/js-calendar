import { createCalendar } from "@octolo/js-calendar";
import type {
  Calendar,
  CalendarConfig,
  EventInput,
  ViewName,
} from "@octolo/js-calendar";
import {
  createDatePicker,
  createDatePopover,
  createDateRangePicker,
  createDateRangePopover,
  createPickerTrigger,
} from "@octolo/js-calendar-pickers";
import type {
  Picker,
  PickerOptions,
  RangeValue,
} from "@octolo/js-calendar-pickers";
export class JsCalendarElement extends HTMLElement {
  static get observedAttributes() {
    return [
      "locale",
      "view",
      "date",
      "calendar-system",
      "week-starts-on",
      "time-zone",
      "theme",
      "size",
      "color-scheme",
      "radius",
      "border-width",
      "theme-color",
      "theme-text-color",
    ];
  }
  #config: CalendarConfig = {};
  #calendar?: Calendar;
  #events?: EventInput[];
  get calendar() {
    return this.#calendar;
  }
  get config() {
    return this.#config;
  }
  set config(config: CalendarConfig) {
    this.#config = config ?? {};
    if (this.isConnected) this.#mount();
  }
  get events() {
    return this.#events;
  }
  set events(events: EventInput[] | undefined) {
    this.#events = events;
    if (this.isConnected) this.#mount();
  }
  connectedCallback() {
    this.#mount();
  }
  disconnectedCallback() {
    this.#calendar?.destroy();
    this.#calendar = undefined;
  }
  attributeChangedCallback() {
    if (this.isConnected) this.#mount();
  }
  #mount() {
    this.#calendar?.destroy();
    const attr = (key: string) => this.getAttribute(key) ?? undefined;
    const appearance = { ...this.#config.appearance };
    for (const [attrName, key] of [
      ["theme", "theme"],
      ["size", "size"],
      ["color-scheme", "colorScheme"],
      ["radius", "radius"],
      ["border-width", "borderWidth"],
      ["theme-color", "themeColor"],
      ["theme-text-color", "themeTextColor"],
    ] as const) {
      const v = attr(attrName);
      if (v) Object.assign(appearance, { [key]: v });
    }
    this.#calendar = createCalendar(this, {
      ...this.#config,
      events: this.#events ?? this.#config.events,
      locale: attr("locale") ?? this.#config.locale,
      view: (attr("view") as ViewName | undefined) ?? this.#config.view,
      date: attr("date") ?? this.#config.date,
      calendarSystem: attr("calendar-system") ?? this.#config.calendarSystem,
      weekStartsOn:
        attr("week-starts-on") !== undefined
          ? Number(attr("week-starts-on"))
          : this.#config.weekStartsOn,
      timeZone: attr("time-zone") ?? this.#config.timeZone,
      appearance,
    });
    for (const name of [
      "event:click",
      "event:created",
      "event:updated",
      "event:deleted",
      "view:change",
      "date:change",
      "filter:change",
      "error",
    ])
      this.#calendar.on(name, (detail) =>
        this.dispatchEvent(
          new CustomEvent(`jsc:${name}`, {
            detail,
            bubbles: true,
            composed: true,
          }),
        ),
      );
  }
}
function pickerAppearance(
  element: HTMLElement,
  current: PickerOptions<unknown>["appearance"],
) {
  return {
    theme:
      (element.getAttribute("theme") as
        | "none"
        | "default"
        | "glass"
        | "octolo"
        | "octolo-primary"
        | "octolo-secondary") ?? current?.theme,
    size:
      (element.getAttribute("size") as "small" | "normal" | "large") ??
      current?.size,
    colorScheme:
      (element.getAttribute("color-scheme") as "auto" | "light" | "dark") ??
      current?.colorScheme,
    radius: element.getAttribute("radius") ?? current?.radius,
    borderWidth: element.getAttribute("border-width") ?? current?.borderWidth,
    themeColor: element.getAttribute("theme-color") ?? current?.themeColor,
    themeTextColor:
      element.getAttribute("theme-text-color") ?? current?.themeTextColor,
  };
}
export class JsDatePickerElement extends HTMLElement {
  static get observedAttributes() {
    return [
      "value",
      "popover",
      "theme",
      "size",
      "color-scheme",
      "radius",
      "border-width",
      "theme-color",
      "theme-text-color",
    ];
  }
  #picker?: Picker<string>;
  #trigger?: { destroy(): void };
  #options: PickerOptions<string> = {};
  get config() {
    return this.#options;
  }
  set config(value: PickerOptions<string>) {
    this.#options = value ?? {};
    if (this.isConnected) this.#mount();
  }
  get value() {
    return this.#picker?.getValue();
  }
  set value(value: string | undefined) {
    this.#options = { ...this.#options, value };
    this.#picker?.setValue(value);
  }
  connectedCallback() {
    this.#mount();
  }
  disconnectedCallback() {
    this.#picker?.destroy();
    this.#picker = undefined;
    this.#trigger?.destroy();
    this.#trigger = undefined;
  }
  attributeChangedCallback() {
    if (this.isConnected) this.#mount();
  }
  #mount() {
    this.#picker?.destroy();
    this.#trigger?.destroy();
    this.#trigger = undefined;
    const appearance = pickerAppearance(this, this.#options.appearance);
    const options: PickerOptions<string> = {
      ...this.#options,
      value: this.#options.value ?? this.getAttribute("value") ?? undefined,
      appearance,
      onChange: (value) => {
        this.#options.onChange?.(value);
        this.dispatchEvent(
          new CustomEvent("jsc:change", {
            detail: value,
            bubbles: true,
            composed: true,
          }),
        );
      },
    };
    if (this.#options.popover || this.hasAttribute("popover")) {
      const trigger = createPickerTrigger(this, appearance, "Date");
      this.#trigger = trigger;
      this.#picker = createDatePopover(trigger.element, options);
      return;
    }
    this.#picker = createDatePicker(this, options);
  }
}
export class JsDateRangePickerElement extends HTMLElement {
  static get observedAttributes() {
    return [
      "popover",
      "theme",
      "size",
      "color-scheme",
      "radius",
      "border-width",
      "theme-color",
      "theme-text-color",
    ];
  }
  #picker?: Picker<RangeValue>;
  #trigger?: { destroy(): void };
  #options: PickerOptions<RangeValue> = {};
  get config() {
    return this.#options;
  }
  set config(v: PickerOptions<RangeValue>) {
    this.#options = v ?? {};
    if (this.isConnected) this.#mount();
  }
  connectedCallback() {
    this.#mount();
  }
  disconnectedCallback() {
    this.#picker?.destroy();
    this.#picker = undefined;
    this.#trigger?.destroy();
    this.#trigger = undefined;
  }
  attributeChangedCallback() {
    if (this.isConnected) this.#mount();
  }
  #mount() {
    this.#picker?.destroy();
    this.#trigger?.destroy();
    this.#trigger = undefined;
    const appearance = pickerAppearance(this, this.#options.appearance);
    const options: PickerOptions<RangeValue> = {
      ...this.#options,
      appearance,
      onChange: (value) => {
        this.#options.onChange?.(value);
        this.dispatchEvent(
          new CustomEvent("jsc:change", {
            detail: value,
            bubbles: true,
            composed: true,
          }),
        );
      },
    };
    if (this.#options.popover || this.hasAttribute("popover")) {
      const trigger = createPickerTrigger(this, appearance, "Période");
      this.#trigger = trigger;
      this.#picker = createDateRangePopover(trigger.element, options);
      return;
    }
    this.#picker = createDateRangePicker(this, options);
  }
}
export function registerCalendarElements() {
  if (!customElements.get("js-calendar"))
    customElements.define("js-calendar", JsCalendarElement);
  if (!customElements.get("js-calendar-date-picker"))
    customElements.define("js-calendar-date-picker", JsDatePickerElement);
  if (!customElements.get("js-calendar-range-picker"))
    customElements.define("js-calendar-range-picker", JsDateRangePickerElement);
}
registerCalendarElements();
