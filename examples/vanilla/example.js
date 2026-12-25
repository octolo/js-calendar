const calendar = JsCalendar.createCalendar(
  document.querySelector("#calendar"),
  {
    locale: "fr-FR",
    date: "2026-02-02",
    timeZone: "Europe/Paris",
    events: [
      {
        id: "ag",
        title: "Assemblée générale",
        start: "2026-02-02T14:00:00+01:00",
        end: "2026-02-02T16:00:00+01:00",
        type: "AG",
        permissions: { move: false, edit: false, delete: false, resize: false },
      },
      {
        id: "ca",
        title: "Conseil d’administration",
        start: "2026-02-02T17:00:00+01:00",
        end: "2026-02-02T18:00:00+01:00",
        type: "CA",
      },
    ],
    dimensions: [{ id: "type", label: "Type" }],
    appearance: { theme: "default", radius: "8px", borderWidth: "1px" },
  },
);
window.exampleCalendar = calendar;
