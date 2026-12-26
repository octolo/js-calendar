# @octolo/js-calendar-vue

```vue
<script setup>
import { JsCalendar } from "@octolo/js-calendar-vue";
import "@octolo/js-calendar/style.css";
const config = { date: "2026-02-02", appearance: { radius: "8px" } };
const events = [{ id: "1", title: "AGM", start: "2026-02-02" }];
</script>
<template>
  <JsCalendar :config="config" :events="events" @ready="calendar => console.log(calendar)" />
</template>
```

Exports `JsCalendar`, `JsDatePicker`, `JsDateRangePicker`, and `useCalendar`.
`appearance` and `config.popover` follow the same contract as the Vanilla
core. The wrapper remounts the core when `config` identity changes. The
`events` prop updates local events. Core hooks go through `config`. Vue
unmount calls `destroy()`. For pickers, also import their CSS.
