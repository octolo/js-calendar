import "@octolo/js-calendar-web-component";
import type { JsCalendarElement } from "@octolo/js-calendar-web-component";
const widget = document.createElement("js-calendar") as JsCalendarElement;
widget.config = {
  locale: "fr-FR",
  date: "2026-02-02",
  appearance: { radius: "12px" },
  events: [
    { id: "one", title: "Événement Web Component", start: "2026-02-02" },
  ],
};
document.querySelector("#app")!.append(widget);
