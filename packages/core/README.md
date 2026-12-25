# @octolo/js-calendar

Cœur Vanilla. Les contrôles viennent de js-dynamic-form, les dialogues,
alertes et infobulles de js-overlay, l’apparence de js-ui.

~~~js
import { createCalendar } from "@octolo/js-calendar";
import "@octolo/js-calendar/style.css";
const calendar = createCalendar(document.querySelector("#calendar"), {
  date:"2026-02-02", locale:"fr-FR",
  events:[{id:"1", title:"Assemblée générale", start:"2026-02-02T14:00:00+01:00"}],
  appearance:{theme:"glass", radius:"6px", borderWidth:"1px"}
});
await calendar.ready;
calendar.getPage(); // jours visibles de la période courante
~~~

Sans bundler, charger dist/full.css puis browser/js-calendar.js et utiliser
JsCalendar.createCalendar. Pour les sources, permissions, filtres, hooks et
API, consulter docs/API.md. Appeler destroy() au démontage.
Le CSS est explicite.
