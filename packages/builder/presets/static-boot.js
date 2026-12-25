import { bootDemoPage } from "@octolo/js-builder";
import {
  calendarDemoCodeSources,
  initializePresetPage,
  validatePresets,
} from "./page.js";

bootDemoPage({
  sources: calendarDemoCodeSources,
  missingDemoMessage:
    "Missing demo shell bundle. Run `npm run build` before opening index.html via file://.",
  getDemo: () => globalThis.JSCalendarDemo,
  catalog: globalThis.JSCalendarPresetCatalog,
  validatePresets,
  initializePresetPage,
});
