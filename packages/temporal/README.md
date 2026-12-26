# @octolo/js-calendar-temporal

Date math with no DOM and no Octolo product dependency.
Exports `isDay`, `addDays`, `daysBetween`, `monthRange`, `monthGrid`,
`shiftMonth`, `formatDay`, `civilDay`, `wallToInstant`, `instantToWall`,
`rangeInstants`, and related helpers.

Civil dates use `YYYY-MM-DD`. Instants are UTC with an offset. Intervals
are half-open. Non-Gregorian conversion uses the browser Intl APIs.
Nonexistent local times are rejected. Ambiguous times accept
`earlier`, `later`, or `reject`.

```js
import { monthGrid, wallToInstant } from "@octolo/js-calendar-temporal";
console.log(monthGrid("2026-02-02", "chinese"));
console.log(wallToInstant("2026-02-02T14:00", "Europe/Paris"));
```
