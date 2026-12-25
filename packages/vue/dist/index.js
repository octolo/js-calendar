// packages/vue/src/index.ts
import {
  defineComponent,
  h,
  onMounted,
  onBeforeUnmount,
  ref,
  shallowRef,
  watch
} from "vue";
import { createCalendar } from "@octolo/js-calendar";
import {
  createDatePicker,
  createDatePopover,
  createDateRangePicker,
  createDateRangePopover,
  createPickerTrigger
} from "@octolo/js-calendar-pickers";
function useCalendar(host, config, events = () => void 0, onReady) {
  const calendar = shallowRef();
  let mounted = false;
  const mount = () => {
    calendar.value?.destroy();
    if (host.value) {
      const c = createCalendar(host.value, {
        ...config(),
        events: events() ?? config()?.events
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
    if (mounted && value !== void 0)
      void calendar.value?.setEvents(value).catch(console.error);
  });
  onBeforeUnmount(() => {
    mounted = false;
    calendar.value?.destroy();
  });
  return calendar;
}
var JsCalendar = defineComponent({
  name: "JsCalendar",
  props: {
    config: Object,
    events: Array
  },
  emits: ["ready", "event-click", "event-update"],
  setup(props, { emit, expose }) {
    const host = ref(null);
    const calendar = useCalendar(
      host,
      () => props.config,
      () => props.events,
      (c) => {
        c.on("event:click", (detail) => emit("event-click", detail));
        c.on("event:updated", (detail) => emit("event-update", detail));
        emit("ready", c);
      }
    );
    expose({ calendar });
    return () => h("div", { ref: host, class: "jsc-host" });
  }
});
var JsDatePicker = defineComponent({
  name: "JsDatePicker",
  props: {
    config: { type: Object, required: true }
  },
  emits: ["change"],
  setup(props, { emit }) {
    const host = ref(null);
    let picker;
    let trigger;
    const mount = () => {
      picker?.destroy();
      trigger?.destroy();
      trigger = void 0;
      if (!host.value) return;
      const options = {
        ...props.config,
        onChange: (v) => {
          props.config.onChange?.(v);
          emit("change", v);
        }
      };
      if (props.config.popover) {
        const next = createPickerTrigger(
          host.value,
          props.config.appearance ?? {},
          "Date"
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
  }
});
var JsDateRangePicker = defineComponent({
  name: "JsDateRangePicker",
  props: {
    config: {
      type: Object,
      required: true
    }
  },
  emits: ["change"],
  setup(props, { emit }) {
    const host = ref(null);
    let picker;
    let trigger;
    const mount = () => {
      picker?.destroy();
      trigger?.destroy();
      trigger = void 0;
      if (!host.value) return;
      const options = {
        ...props.config,
        onChange: (v) => {
          props.config.onChange?.(v);
          emit("change", v);
        }
      };
      if (props.config.popover) {
        const next = createPickerTrigger(
          host.value,
          props.config.appearance ?? {},
          "P\xE9riode"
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
  }
});
export {
  JsCalendar,
  JsDatePicker,
  JsDateRangePicker,
  useCalendar
};
