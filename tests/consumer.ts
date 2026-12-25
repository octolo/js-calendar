import {
  createCalendar,
  type CalendarConfig,
  RestEventProvider,
} from "@octolo/js-calendar";
import {
  createDatePicker,
  type PickerOptions,
} from "@octolo/js-calendar-pickers";
import { JsCalendar } from "@octolo/js-calendar-react";
import { JsCalendar as VueCalendar } from "@octolo/js-calendar-vue";
import type { JsCalendarElement } from "@octolo/js-calendar-web-component";
const config: CalendarConfig = {
  sources: [
    {
      id: "api",
      label: "API",
      provider: new RestEventProvider({
        endpoint: "/api/events",
        searchParam: "q",
      }),
    },
    {
      id: "crm",
      label: "CRM",
      url: "/api/crm/events",
      itemsPath: "results",
      searchParam: "q",
      display: "event",
      fields: { id: "uuid", title: "name", start: "begin" },
    },
  ],
  search: { url: "/api/events/search", param: "search" },
};
const picker: PickerOptions<string> = { value: "2026-02-02" };
void [
  createCalendar,
  config,
  createDatePicker,
  picker,
  JsCalendar,
  VueCalendar,
];
declare const calendar: import("@octolo/js-calendar").CalendarApi;
void calendar.goToVisibleEvent(1);
const e: JsCalendarElement | undefined = undefined;
void e;
