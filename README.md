# @octolo/js-calendar

Bibliothèque calendaire frontend dans le même moule que js-overlay et
js-dynamic-form : un cœur Vanilla, des wrappers Vue / React / Web Component,
et un navigateur de presets construit avec js-builder.

```text
packages/temporal         dates civiles, calendriers Intl, fuseaux
packages/core             @octolo/js-calendar
packages/pickers          date / période, popovers js-overlay
packages/builder          presets et démo
packages/web-component    <js-calendar>
packages/react            composants React
packages/vue              composants Vue
```

Les inputs viennent de js-dynamic-form. Les dialogues, popovers, alertes et
infobulles viennent de js-overlay. L’apparence commune est `theme`, `size`,
`colorScheme`, `radius`, `borderWidth`, `themeColor` et `themeTextColor`.

Le CSS n’est jamais injecté :

```js
import { createCalendar, calendarPage } from "@octolo/js-calendar";
import "@octolo/js-calendar/style.css";

calendarPage({
  calendarSystem: "gregory",
  format: "month",
  date: "2026-02-02",
  weekStartsOn: 1,
});
```

## Essayer

Ouvrir `packages/builder/presets/index.html`. Le navigateur reprend le chrome
js-overlay / js-dynamic-form : composant, preset, framework (Vanilla, React,
Vue), Builder / Playground / Code, et options globales avec les presets
Frosted, Midnight, Ocean, Rose, Ink, Citrus.

## Commandes

```bash
npm install
npm run build
npm test
npx playwright install chromium
npm run test:browser
npm run typecheck
```

## Publication

La publication passe par GitHub Actions et npm trusted publishing.
Configure le Trusted Publisher de chaque paquet `@octolo/js-calendar*` :

- Organization: `octolo`
- Repository: `js-calendar`
- Workflow filename: `publish.yml`
- Allow direct `npm publish`

La version de chaque `package.json` doit correspondre au tag. Une version déjà
présente sur npm ne peut pas être republiée.

```bash
git tag v0.1.0
git push origin v0.1.0
```

## Intégrations

| Paquet | Rôle |
| --- | --- |
| `@octolo/js-calendar` | Calendrier Vanilla |
| `@octolo/js-calendar-pickers` | Date et période |
| `@octolo/js-calendar-builder` | Presets et démo |
| `@octolo/js-calendar-web-component` | Éléments HTML |
| `@octolo/js-calendar-react` | React |
| `@octolo/js-calendar-vue` | Vue |
|
