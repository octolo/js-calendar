# @octolo/js-calendar-react

~~~jsx
import React, { useMemo } from "react";
import { JsCalendar, JsDatePicker } from "@octolo/js-calendar-react";
import "@octolo/js-calendar/style.css";
import "@octolo/js-calendar-pickers/style.css";

export function Example() {
  const config=useMemo(()=>({date:"2026-02-02", appearance:{radius:"8px"}}),[]);
  return <JsCalendar config={config} events={[{id:"1",title:"AG",start:"2026-02-02"}]} />;
}
~~~

Le wrapper utilise createCalendar. Conserver config stable entre renders
pour ne pas recréer le calendrier. Les events sont mis à jour via setEvents.
`appearance` suit theme, size, colorScheme, radius, borderWidth, themeColor
et themeTextColor. `config.popover` ouvre le picker dans un popover js-overlay.
Expose JsCalendar, JsDatePicker, JsDateRangePicker, useCalendar.
onCalendar permet d'obtenir l'instance core, onEventClick/onEventUpdate
écoutent ses événements. Pour intercepter le clic, config.hooks.onEventClick.
