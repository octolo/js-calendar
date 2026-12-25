# @octolo/js-calendar-web-component

~~~html
<link rel="stylesheet" href="full.css">
<script src="js-calendar-web-component.js"></script>
<js-calendar date="2026-02-02" locale="fr-FR" week-starts-on="1" theme="glass" radius="8px" theme-color="#216b64"></js-calendar>
<script>
  document.querySelector("js-calendar").events = [
    {id:"1",title:"AG",start:"2026-02-02"}
  ];
</script>
~~~

En ESM : importer @octolo/js-calendar-web-component (enregistrement des
éléments) et @octolo/js-calendar/style.css ; ajouter le CSS pickers pour
js-calendar-date-picker et js-calendar-range-picker. Les propriétés config et
events acceptent les objets JavaScript, notamment les providers et callbacks.
Les événements DOM sont préfixés jsc:, ex. jsc:event:click.
À la déconnexion, le calendrier est détruit.
