# @octolo/js-calendar-vue

~~~vue
<script setup>
import { JsCalendar } from "@octolo/js-calendar-vue";
import "@octolo/js-calendar/style.css";
const config={date:"2026-02-02",appearance:{radius:"8px"}};
const events=[{id:"1",title:"AG",start:"2026-02-02"}];
</script>
<template>
  <JsCalendar :config="config" :events="events" @ready="calendar => console.log(calendar)" />
</template>
~~~

Expose JsCalendar, JsDatePicker, JsDateRangePicker et useCalendar.
`appearance` et `config.popover` suivent le même contrat que le cœur Vanilla.
Le wrapper remonte le cœur si config change d'identité ; la prop events
actualise les événements locaux. Hooks du cœur via config. Le démontage
Vue appelle destroy(). Pour les pickers, importer aussi leur CSS.
