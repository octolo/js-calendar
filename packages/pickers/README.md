# @octolo/js-calendar-pickers

Widgets date et période. js-ui fournit l’apparence, js-overlay les popovers,
js-dynamic-form les boutons de navigation et le pont de champ date.

```js
import { createDateRangePicker, mountDateField } from "@octolo/js-calendar-pickers";
import "@octolo/js-calendar-pickers/style.css";

const range = createDateRangePicker(document.querySelector("#range"), {
  value: { start: "2026-02-02", end: "2026-02-06" },
  appearance: { theme: "glass", radius: "12px", borderWidth: "1px" },
  onChange: console.log
});
const unmount = mountDateField(document.querySelector("input[type=date]"));
```
