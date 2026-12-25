import { createElement } from "react";
import { createRoot } from "react-dom/client";
import {
  JsCalendar,
  JsDatePicker,
  JsDateRangePicker,
} from "../../react/src/index.ts";
import type {
  FrameworkPreviewConfig,
  FrameworkPreviewController,
} from "./framework-preview-types.ts";

function renderPreview(config: FrameworkPreviewConfig) {
  if (config.kind === "calendar") {
    return createElement(JsCalendar, { config: config.config });
  }
  if (config.kind === "range-picker") {
    return createElement(JsDateRangePicker, { config: config.config });
  }
  return createElement(JsDatePicker, { config: config.config });
}

export function mountPreview(
  host: HTMLElement,
  config: FrameworkPreviewConfig,
): FrameworkPreviewController {
  const root = createRoot(host);
  root.render(renderPreview(config));
  return {
    update(nextConfig) {
      root.render(renderPreview(nextConfig));
    },
    destroy() {
      root.unmount();
    },
  };
}
