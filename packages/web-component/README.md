# @octolo/js-calendar-web-component

```html
<link rel="stylesheet" href="full.css">
<script src="js-calendar-web-component.js"></script>
<js-calendar date="2026-02-02" locale="fr-FR" week-starts-on="1" theme="glass" radius="8px" theme-color="#216b64"></js-calendar>
<script>
  document.querySelector("js-calendar").events = [
    { id: "1", title: "AGM", start: "2026-02-02" }
  ];
</script>
```

In ESM, import `@octolo/js-calendar-web-component` to register the elements
and `@octolo/js-calendar/style.css`. Also load the pickers CSS for
`js-calendar-date-picker` and `js-calendar-range-picker`. The `config` and
`events` properties accept JavaScript objects, including providers and
callbacks. DOM events are prefixed with `jsc:`, for example
`jsc:event:click`. Disconnecting the element destroys the calendar.
