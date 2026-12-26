# @octolo/js-calendar

Frontend calendar library in the same shape as js-overlay and
js-dynamic-form: a Vanilla core, Vue / React / Web Component wrappers,
and a preset browser built with js-builder.

```text
packages/temporal         civil dates, Intl calendars, time zones
packages/core             @octolo/js-calendar
packages/pickers          date / range, js-overlay popovers
packages/builder          presets and demo
packages/web-component    <js-calendar>
packages/react            React components
packages/vue              Vue components
```

Inputs come from js-dynamic-form. Dialogs, popovers, alerts, and
tooltips come from js-overlay. Shared appearance is `theme`, `size`,
`colorScheme`, `radius`, `borderWidth`, `themeColor`, and `themeTextColor`.

CSS is never injected:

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

## Try it

Open `packages/builder/presets/index.html`. The browser reuses the
js-overlay / js-dynamic-form chrome: component, preset, framework
(Vanilla, React, Vue), Builder / Playground / Code, and global options
with the Frosted, Midnight, Ocean, Rose, Ink, and Citrus presets.

## Commands

```bash
npm install
npm run build
npm test
npx playwright install chromium
npm run test:browser
npm run typecheck
```

## Publishing

Publishing uses GitHub Actions and npm trusted publishing.
Configure the Trusted Publisher for every `@octolo/js-calendar*` package:

- Organization: `octolo`
- Repository: `js-calendar`
- Workflow filename: `publish.yml`
- Allow direct `npm publish`

Every `package.json` version must match the tag. A version already on
npm cannot be published again.

```bash
git tag v0.1.1
git push origin v0.1.1
```

## Integrations

| Package | Role |
| --- | --- |
| `@octolo/js-calendar` | Vanilla calendar |
| `@octolo/js-calendar-temporal` | Dates, calendars, and time zones |
| `@octolo/js-calendar-pickers` | Date and range pickers |
| `@octolo/js-calendar-builder` | Presets and demo |
| `@octolo/js-calendar-web-component` | HTML elements |
| `@octolo/js-calendar-react` | React |
| `@octolo/js-calendar-vue` | Vue |
