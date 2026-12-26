# @octolo/js-calendar

Vanilla core. Controls come from js-dynamic-form, dialogs, alerts, and
tooltips from js-overlay, and appearance from js-ui.

```js
import { createCalendar } from "@octolo/js-calendar";
import "@octolo/js-calendar/style.css";
const calendar = createCalendar(document.querySelector("#calendar"), {
  date: "2026-02-02",
  locale: "fr-FR",
  events: [{ id: "1", title: "Annual general meeting", start: "2026-02-02T14:00:00+01:00" }],
  appearance: { theme: "glass", radius: "6px", borderWidth: "1px" }
});
await calendar.ready;
calendar.getPage(); // visible days of the current period
```

Without a bundler, load `dist/full.css`, then `browser/js-calendar.js`, and
use `JsCalendar.createCalendar`. See `docs/API.md` for sources, permissions,
filters, hooks, and the rest of the API. Call `destroy()` on unmount.
CSS is loaded explicitly.
