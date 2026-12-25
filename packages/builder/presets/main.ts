import * as JSCalendar from "../../core/src/index.ts";
import * as JSCalendarPickers from "../../pickers/src/index.ts";
import * as JSCalendarBuilder from "../src/index.ts";
import { initializeDemoShell } from "./demo-shell.ts";
import * as JSCalendarReactPreview from "./framework-preview-react.tsx";
import * as JSCalendarVuePreview from "./framework-preview-vue.ts";
import { bootDemoPage } from "@octolo/js-builder";
import {
  calendarDemoCodeSources,
  initializePresetPage,
  validatePresets,
} from "./page.js";

import "../../core/src/style.css";
import "../../pickers/src/style.css";
import "./demo-shell.css";

Object.assign(globalThis, {
  JsCalendar: JSCalendar,
  JsCalendarPickers: JSCalendarPickers,
  JSCalendarBuilder,
  JSCalendarDemo: { initializeDemoShell },
  JSCalendarReactPreview,
  JSCalendarVuePreview,
});

await import("./catalog.js");

bootDemoPage({
  sources: calendarDemoCodeSources,
  initializeDemoShell,
  catalog: (globalThis as { JSCalendarPresetCatalog?: unknown })
    .JSCalendarPresetCatalog,
  validatePresets,
  initializePresetPage,
});
