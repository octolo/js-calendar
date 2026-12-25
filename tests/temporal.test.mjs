import test from "node:test";
import assert from "node:assert/strict";
import {
  addDays,
  daysBetween,
  monthGrid,
  monthRange,
  shiftMonth,
  shiftYear,
  yearRange,
  weekNumber,
  formatDay,
  wallToInstant,
  instantToWall,
  rangeInstants,
  calendarSupported,
  isDay,
  civilDay,
} from "../packages/temporal/dist/index.js";

test("civil date validation and leap day", () => {
  assert.equal(isDay("2024-02-29"), true);
  assert.equal(isDay("2026-02-29"), false);
  assert.equal(addDays("2024-02-29", 1), "2024-03-01");
  assert.equal(daysBetween("2026-02-01", "2026-03-01"), 28);
});
test("week numbers follow the displayed week start", () => {
  assert.equal(weekNumber("2026-01-01"), 1);
  assert.equal(weekNumber("2026-01-26"), 5);
  assert.equal(weekNumber("2026-02-02"), 6);
  assert.equal(weekNumber("2025-12-29"), 1);
  assert.equal(weekNumber("2026-02-02", 0), 5);
});
test("Gregorian month includes surrounding week when needed", () => {
  const m = monthGrid("2026-02-02");
  assert.equal(m.start, "2026-02-01");
  assert.equal(m.end, "2026-03-01");
  assert.equal(m.visible.start, "2026-01-26");
  assert.equal(m.visible.end, "2026-03-02");
  assert.equal(shiftMonth("2026-01-31", 1), "2026-02-28");
  const year = yearRange("2026-02-02");
  assert.equal(year.start, "2026-01-01");
  assert.equal(year.end, "2027-01-01");
  assert.equal(shiftYear("2026-02-02", 1), "2027-02-02");
  assert.equal(shiftYear("2024-02-29", 1), "2025-02-28");
});
test("non-Gregorian month is calculated using real month boundaries", () => {
  for (const system of ["chinese", "hebrew", "islamic-umalqura", "persian"]) {
    if (!calendarSupported(system)) continue;
    const r = monthRange("2026-02-02", system);
    assert.ok(r.start < r.end);
    assert.ok(r.start <= "2026-02-02" && r.end > "2026-02-02");
    assert.notEqual(
      formatDay(r.start, "en", system, { month: "long" }),
      formatDay(addDays(r.start, -1), "en", system, { month: "long" }),
    );
    assert.equal(
      formatDay(r.start, "en", system, { month: "long" }),
      formatDay(addDays(r.end, -1), "en", system, { month: "long" }),
    );
  }
});
test("zoned timestamps are invariant and handle DST gaps and folds", () => {
  assert.equal(
    wallToInstant("2026-02-02T14:00", "Europe/Paris"),
    "2026-02-02T13:00:00.000Z",
  );
  assert.equal(
    instantToWall("2026-02-02T13:00:00Z", "Europe/Paris"),
    "2026-02-02T14:00",
  );
  assert.throws(
    () => wallToInstant("2026-03-29T02:30", "Europe/Paris"),
    /does not exist/,
  );
  assert.equal(
    wallToInstant("2026-10-25T02:30", "Europe/Paris", "earlier"),
    "2026-10-25T00:30:00.000Z",
  );
  assert.equal(
    wallToInstant("2026-10-25T02:30", "Europe/Paris", "later"),
    "2026-10-25T01:30:00.000Z",
  );
  assert.throws(
    () => wallToInstant("2026-10-25T02:30", "Europe/Paris", "reject"),
    /Ambiguous/,
  );
});
test("range boundaries account for 23h and 25h days", () => {
  const spring = rangeInstants(
    { start: "2026-03-29", end: "2026-03-30" },
    "Europe/Paris",
  );
  assert.equal(
    (Date.parse(spring.end) - Date.parse(spring.start)) / 3600000,
    23,
  );
  const fall = rangeInstants(
    { start: "2026-10-25", end: "2026-10-26" },
    "Europe/Paris",
  );
  assert.equal((Date.parse(fall.end) - Date.parse(fall.start)) / 3600000, 25);
  assert.equal(civilDay("2026-02-01T23:55:00Z", "Europe/Paris"), "2026-02-02");
});
