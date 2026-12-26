# @octolo/js-calendar-react

```jsx
import React, { useMemo } from "react";
import { JsCalendar, JsDatePicker } from "@octolo/js-calendar-react";
import "@octolo/js-calendar/style.css";
import "@octolo/js-calendar-pickers/style.css";

export function Example() {
  const config = useMemo(() => ({ date: "2026-02-02", appearance: { radius: "8px" } }), []);
  return <JsCalendar config={config} events={[{ id: "1", title: "AGM", start: "2026-02-02" }]} />;
}
```

The wrapper uses `createCalendar`. Keep `config` stable across renders so
the calendar is not recreated. Events are updated with `setEvents`.
`appearance` follows `theme`, `size`, `colorScheme`, `radius`,
`borderWidth`, `themeColor`, and `themeTextColor`. `config.popover` opens
the picker in a js-overlay popover.
Exports `JsCalendar`, `JsDatePicker`, `JsDateRangePicker`, and `useCalendar`.
`onCalendar` returns the core instance. `onEventClick` / `onEventUpdate`
listen to its events. To intercept a click, use `config.hooks.onEventClick`.
