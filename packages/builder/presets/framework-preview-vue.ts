import { createApp, h, reactive } from "vue";
import {
  JsCalendar,
  JsDatePicker,
  JsDateRangePicker,
} from "../../vue/src/index.ts";
import type {
  FrameworkPreviewConfig,
  FrameworkPreviewController,
} from "./framework-preview-types.ts";

export function mountPreview(
  host: HTMLElement,
  config: FrameworkPreviewConfig,
): FrameworkPreviewController {
  const state = reactive({ config });
  const app = createApp({
    setup() {
      return () => {
        if (state.config.kind === "calendar") {
          return h(JsCalendar, { config: state.config.config });
        }
        if (state.config.kind === "range-picker") {
          return h(JsDateRangePicker, { config: state.config.config });
        }
        return h(JsDatePicker, { config: state.config.config });
      };
    },
  });
  app.mount(host);
  return {
    update(nextConfig) {
      state.config = nextConfig;
    },
    destroy() {
      app.unmount();
    },
  };
}
