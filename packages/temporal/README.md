# @octolo/js-calendar-temporal

Calcul temporel indépendant du DOM et des produits Octolo.
Expose isDay, addDays, daysBetween, monthRange, monthGrid, shiftMonth,
formatDay, civilDay, wallToInstant, instantToWall, rangeInstants, etc.

Dates civiles YYYY-MM-DD ; instants UTC avec offset ; intervalles semi-ouverts.
Les conversions non grégoriennes utilisent les capacités Intl du navigateur.
Les heures locales inexistantes sont rejetées ; ambiguïtés earlier/later/reject.

~~~js
import {monthGrid,wallToInstant} from "@octolo/js-calendar-temporal";
console.log(monthGrid("2026-02-02","chinese"));
console.log(wallToInstant("2026-02-02T14:00","Europe/Paris"));
~~~
