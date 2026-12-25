import {
  defineComponent,
  h,
  onMounted,
  onBeforeUnmount,
  ref,
  shallowRef,
  watch,
} from "vue";
import type { PropType, Ref } from "vue";
import { createCalendar } from "@octolo/js-calendar";
import type { Calendar, CalendarConfig, EventInput } from "@octolo/js-calendar";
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
export function useCalendar(
  host: Ref<HTMLElement | null>,
  config: () => CalendarConfig | undefined,
  events: () => EventInput[] | undefined = () => undefined,
  onReady?: (calendar: Calendar) => void,
) {
  const calendar = shallowRef<Calendar>();
  let mounted = false;
  const mount = () => {
    calendar.value?.destroy();
    if (host.value) {
      const c = createCalendar(host.value, {
        ...config(),
        events: events() ?? config()?.events,
      });
      calendar.value = c;
      onReady?.(c);
    }
  };
  onMounted(() => {
    mounted = true;
    mount();
  });
  watch(config, () => {
    if (mounted) mount();
  });
  watch(events, (value) => {
    if (mounted && value !== undefined)
      void calendar.value?.setEvents(value).catch(console.error);
  });
  onBeforeUnmount(() => {
    mounted = false;
    calendar.value?.destroy();
  });
  return calendar;
}
export const JsCalendar = defineComponent({
  name: "JsCalendar",
  props: {
    config: Object as PropType<CalendarConfig>,
    events: Array as PropType<EventInput[]>,
  },
  emits: ["ready", "event-click", "event-update"],
  setup(props, { emit, expose }) {
    const host = ref<HTMLElement | null>(null);
    const calendar = useCalendar(
      host,
      () => props.config,
      () => props.events,
      (c) => {
        c.on("event:click", (detail) => emit("event-click", detail));
        c.on("event:updated", (detail) => emit("event-update", detail));
        emit("ready", c);
      },
    );
    expose({ calendar });
    return () => h("div", { ref: host, class: "jsc-host" });
  },
});
export const JsDatePicker = defineComponent({
  name: "JsDatePicker",
  props: {
    config: { type: Object as PropType<PickerOptions<string>>, required: true },
  },
  emits: ["change"],
  setup(props, { emit }) {
    const host = ref<HTMLElement | null>(null);
    let picker: Picker<string> | undefined;
    let trigger: { destroy(): void } | undefined;
    const mount = () => {
      picker?.destroy();
      trigger?.destroy();
      trigger = undefined;
      if (!host.value) return;
      const options = {
        ...props.config,
        onChange: (v: string) => {
          props.config.onChange?.(v);
          emit("change", v);
        },
      };
      if (props.config.popover) {
        const next = createPickerTrigger(
          host.value,
          props.config.appearance ?? {},
          "Date",
        );
        trigger = next;
        picker = createDatePopover(next.element, options);
        return;
      }
      picker = createDatePicker(host.value, options);
    };
    onMounted(mount);
    watch(() => props.config, mount);
    onBeforeUnmount(() => {
      picker?.destroy();
      trigger?.destroy();
    });
    return () => h("div", { ref: host, class: "jsc-host" });
  },
});
export const JsDateRangePicker = defineComponent({
  name: "JsDateRangePicker",
  props: {
    config: {
      type: Object as PropType<PickerOptions<RangeValue>>,
      required: true,
    },
  },
  emits: ["change"],
  setup(props, { emit }) {
    const host = ref<HTMLElement | null>(null);
    let picker: Picker<RangeValue> | undefined;
    let trigger: { destroy(): void } | undefined;
    const mount = () => {
      picker?.destroy();
      trigger?.destroy();
      trigger = undefined;
      if (!host.value) return;
      const options = {
        ...props.config,
        onChange: (v: RangeValue) => {
          props.config.onChange?.(v);
          emit("change", v);
        },
      };
      if (props.config.popover) {
        const next = createPickerTrigger(
          host.value,
          props.config.appearance ?? {},
          "Période",
        );
        trigger = next;
        picker = createDateRangePopover(next.element, options);
        return;
      }
      picker = createDateRangePicker(host.value, options);
    };
    onMounted(mount);
    watch(() => props.config, mount);
    onBeforeUnmount(() => {
      picker?.destroy();
      trigger?.destroy();
    });
    return () => h("div", { ref: host, class: "jsc-host" });
  },
});
