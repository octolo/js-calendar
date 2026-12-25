import { createCalendar } from "@octolo/js-calendar";
const calendar = createCalendar(document.querySelector<HTMLElement>("#app")!, {
  date: "2026-02-02",
  locale: "fr-FR",
  timeZone: "Europe/Paris",
  events: [
    {
      id: "one",
      title: "Événement ES Modules",
      start: "2026-02-02T14:00:00+01:00",
    },
  ],
});
Object.assign(window, { exampleCalendar: calendar });
