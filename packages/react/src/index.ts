import { createElement, useEffect, useRef } from "react";
import type { HTMLAttributes } from "react";
import { createCalendar } from "@octolo/js-calendar";
import type { Calendar, CalendarConfig, EventInput } from "@octolo/js-calendar";
import {
  createDatePicker,
  createDatePopover,
  createDateRangePicker,
  createDateRangePopover,
  createPickerTrigger,
} from "@octolo/js-calendar-pickers";
import type { PickerOptions, RangeValue } from "@octolo/js-calendar-pickers";
export interface CalendarProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  "onChange"
> {
  config?: CalendarConfig;
  events?: EventInput[];
  onCalendar?: (calendar: Calendar) => void;
  onEventClick?: (detail: unknown) => void;
  onEventUpdate?: (detail: unknown) => void;
}
/** Use a referentially stable config to preserve the same calendar instance. */
export function useCalendar(
  config?: CalendarConfig,
  events?: EventInput[],
  onCalendar?: (calendar: Calendar) => void,
  onEventClick?: (detail: unknown) => void,
  onEventUpdate?: (detail: unknown) => void,
) {
  const host = useRef<HTMLDivElement>(null),
    instance = useRef<Calendar | null>(null),
    latest = useRef({ events, onCalendar, onEventClick, onEventUpdate });
  latest.current = { events, onCalendar, onEventClick, onEventUpdate };
  useEffect(() => {
    if (!host.current) return;
    const c = createCalendar(host.current, {
      ...config,
      events: latest.current.events ?? config?.events,
    });
    instance.current = c;
    c.on("event:click", (detail) => latest.current.onEventClick?.(detail));
    c.on("event:updated", (detail) => latest.current.onEventUpdate?.(detail));
    latest.current.onCalendar?.(c);
    return () => {
      c.destroy();
      instance.current = null;
    };
  }, [config]);
  useEffect(() => {
    if (instance.current && events !== undefined)
      void instance.current.setEvents(events).catch(console.error);
  }, [events]);
  return { host, instance };
}
export function JsCalendar({
  config,
  events,
  onCalendar,
  onEventClick,
  onEventUpdate,
  ...props
}: CalendarProps) {
  const { host } = useCalendar(
    config,
    events,
    onCalendar,
    onEventClick,
    onEventUpdate,
  );
  const { className, ...hostProps } = props;
  return createElement("div", {
    ...hostProps,
    className: ["jsc-host", className].filter(Boolean).join(" "),
    ref: host,
  });
}
function usePicker<T>(
  config: PickerOptions<T>,
  create: (host: HTMLElement, options: PickerOptions<T>) => { destroy(): void },
  createPopover: (
    trigger: HTMLElement,
    options: PickerOptions<T>,
  ) => { destroy(): void },
  triggerLabel: string,
) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!host.current) return;
    if (config.popover) {
      const trigger = createPickerTrigger(
        host.current,
        config.appearance ?? {},
        triggerLabel,
      );
      const picker = createPopover(trigger.element, config);
      return () => {
        picker.destroy();
        trigger.destroy();
      };
    }
    const picker = create(host.current, config);
    return () => picker.destroy();
  }, [config, create, createPopover, triggerLabel]);
  return host;
}
export function JsDatePicker({ config }: { config: PickerOptions<string> }) {
  const host = usePicker(config, createDatePicker, createDatePopover, "Date");
  return createElement("div", { className: "jsc-host", ref: host });
}
export function JsDateRangePicker({
  config,
}: {
  config: PickerOptions<RangeValue>;
}) {
  const host = usePicker(
    config,
    createDateRangePicker,
    createDateRangePopover,
    "Période",
  );
  return createElement("div", { className: "jsc-host", ref: host });
}
