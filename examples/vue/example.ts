import { createApp, h } from "vue";
import { JsCalendar, JsDatePicker } from "@octolo/js-calendar-vue";
const config = {
  date: "2026-02-02",
  events: [{ id: "one", title: "Événement Vue", start: "2026-02-02" }],
};
createApp({
  render: () =>
    h("div", [
      h(JsCalendar, { config }),
      h(JsDatePicker, { config: { date: "2026-02-02" } }),
    ]),
}).mount("#app");
