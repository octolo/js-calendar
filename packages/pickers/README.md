# @octolo/js-calendar-pickers

Date and range widgets. js-ui supplies appearance, js-overlay supplies
popovers, and js-dynamic-form supplies navigation buttons and the date
field bridge.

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
