import { createElement } from "react";
import { createRoot } from "react-dom/client";
import { JsCalendar, JsDatePicker } from "@octolo/js-calendar-react";
const config = {
  date: "2026-02-02",
  events: [{ id: "one", title: "Événement React", start: "2026-02-02" }],
};
createRoot(document.querySelector("#app")!).render(
  createElement(
    "div",
    null,
    createElement(JsCalendar, { config }),
    createElement(JsDatePicker, { config: { date: "2026-02-02" } }),
  ),
);
