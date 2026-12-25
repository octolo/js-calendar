// packages/react/src/index.ts
import { createElement, useEffect, useRef } from "react";
import { createCalendar } from "@octolo/js-calendar";
import {
  createDatePicker,
  createDatePopover,
  createDateRangePicker,
  createDateRangePopover,
  createPickerTrigger
} from "@octolo/js-calendar-pickers";
function useCalendar(config, events, onCalendar, onEventClick, onEventUpdate) {
  const host = useRef(null), instance = useRef(null), latest = useRef({ events, onCalendar, onEventClick, onEventUpdate });
  latest.current = { events, onCalendar, onEventClick, onEventUpdate };
  useEffect(() => {
    if (!host.current) return;
    const c = createCalendar(host.current, {
      ...config,
      events: latest.current.events ?? config?.events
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
    if (instance.current && events !== void 0)
      void instance.current.setEvents(events).catch(console.error);
  }, [events]);
  return { host, instance };
}
function JsCalendar({
  config,
  events,
  onCalendar,
  onEventClick,
  onEventUpdate,
  ...props
}) {
  const { host } = useCalendar(
    config,
    events,
    onCalendar,
    onEventClick,
    onEventUpdate
  );
  const { className, ...hostProps } = props;
  return createElement("div", {
    ...hostProps,
    className: ["jsc-host", className].filter(Boolean).join(" "),
    ref: host
  });
}
function usePicker(config, create, createPopover, triggerLabel) {
  const host = useRef(null);
  useEffect(() => {
    if (!host.current) return;
    if (config.popover) {
      const trigger = createPickerTrigger(
        host.current,
        config.appearance ?? {},
        triggerLabel
      );
      const picker2 = createPopover(trigger.element, config);
      return () => {
        picker2.destroy();
        trigger.destroy();
      };
    }
    const picker = create(host.current, config);
    return () => picker.destroy();
  }, [config, create, createPopover, triggerLabel]);
  return host;
}
function JsDatePicker({ config }) {
  const host = usePicker(config, createDatePicker, createDatePopover, "Date");
  return createElement("div", { className: "jsc-host", ref: host });
}
function JsDateRangePicker({
  config
}) {
  const host = usePicker(
    config,
    createDateRangePicker,
    createDateRangePopover,
    "P\xE9riode"
  );
  return createElement("div", { className: "jsc-host", ref: host });
}
export {
  JsCalendar,
  JsDatePicker,
  JsDateRangePicker,
  useCalendar
};
