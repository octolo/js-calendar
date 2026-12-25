import {
  addDays,
  formatDay,
  monthRange,
  startOfWeek,
  today,
  weekNumber,
  yearRange,
} from "@octolo/js-calendar-temporal";
import type { DayRange } from "@octolo/js-calendar-temporal";
import { eventOnDay, isInfoEvent } from "../model/events.ts";
import { element, focusKey } from "../ui/dom.ts";
import type { ViewContext } from "./types.ts";

function monthsIn(year: DayRange, ctx: ViewContext) {
  const months = [];
  let cursor = year.start;
  while (cursor < year.end) {
    const month = monthRange(cursor, ctx.calendarSystem, ctx.locale);
    months.push(month);
    cursor = month.end;
  }
  return months;
}

export function yearView(ctx: ViewContext): HTMLElement {
  const root = element("div", "jsc-year");
  const year = yearRange(ctx.date, ctx.calendarSystem, ctx.locale);
  const current = today(ctx.timeZone);
  const week = Array.from({ length: 7 }, (_, index) =>
    addDays(startOfWeek(year.start, ctx.weekStartsOn), index),
  );
  for (const month of monthsIn(year, ctx)) {
    const section = element("section", "jsc-year-month");
    const title = element(
      "button",
      "jsc-year-month-title",
      formatDay(month.start, ctx.locale, ctx.calendarSystem, { month: "long" }),
    );
    title.type = "button";
    title.dataset.day = month.start;
    title.setAttribute(
      "aria-label",
      `Voir ${formatDay(month.start, ctx.locale, ctx.calendarSystem, {
        month: "long",
        year: "numeric",
      })}`,
    );
    focusKey(title, `month:${month.start}`);
    title.addEventListener("click", () => ctx.onOpenMonth(month.start));
    const grid = element("div", "jsc-year-grid");
    const weekHeading = element("span", "jsc-year-week-heading", "Sem.");
    weekHeading.dataset.jsoTooltip = "Semaine";
    grid.append(weekHeading);
    for (const day of week) {
      const name = element(
        "span",
        "jsc-year-weekday",
        formatDay(day, ctx.locale, "gregory", { weekday: "narrow" }),
      );
      name.dataset.jsoTooltip = formatDay(day, ctx.locale, "gregory", {
        weekday: "long",
      });
      grid.append(name);
    }
    const lastDay = addDays(month.end, -1);
    const firstWeek = startOfWeek(month.start, ctx.weekStartsOn);
    const lastWeek = startOfWeek(lastDay, ctx.weekStartsOn);
    for (
      let weekStart = firstWeek;
      weekStart <= lastWeek;
      weekStart = addDays(weekStart, 7)
    ) {
      const number = weekNumber(weekStart, ctx.weekStartsOn);
      const weekButton = element("button", "jsc-year-week");
      weekButton.append(
        element("span", "jsc-year-week-number", String(number)),
      );
      const spacer = element("span", "jsc-year-count");
      spacer.dataset.empty = "true";
      spacer.setAttribute("aria-hidden", "true");
      weekButton.append(spacer);
      weekButton.type = "button";
      weekButton.dataset.week = String(number);
      weekButton.dataset.day = weekStart;
      weekButton.setAttribute("aria-label", `Voir la semaine ${number}`);
      weekButton.dataset.jsoTooltip = `Semaine ${number}`;
      focusKey(weekButton, `year-week:${month.start}:${weekStart}`);
      weekButton.addEventListener("click", () => ctx.onOpenWeek(weekStart));
      grid.append(weekButton);
      for (let index = 0; index < 7; index++) {
        const day = addDays(weekStart, index);
        if (day < month.start || day >= month.end) {
          grid.append(element("span", "jsc-year-blank"));
          continue;
        }
        const count = ctx.events.filter(
          (event) =>
            !isInfoEvent(event) && eventOnDay(event, day, ctx.timeZone),
        ).length;
        const button = element("button", "jsc-year-day");
        button.append(
          element(
            "span",
            "jsc-year-day-number",
            formatDay(day, ctx.locale, ctx.calendarSystem, { day: "numeric" }),
          ),
        );
        const badge = element(
          "span",
          "jsc-year-count",
          count ? (count > 99 ? "99+" : String(count)) : "",
        );
        badge.setAttribute("aria-hidden", "true");
        badge.dataset.empty = String(!count);
        button.append(badge);
        button.type = "button";
        button.dataset.day = day;
        button.dataset.today = String(day === current);
        button.dataset.events = String(count);
        button.setAttribute(
          "aria-label",
          count
            ? `Voir le ${formatDay(day, ctx.locale, ctx.calendarSystem)}, ${count} événement${count > 1 ? "s" : ""}`
            : `Voir le ${formatDay(day, ctx.locale, ctx.calendarSystem)}`,
        );
        focusKey(button, `year-day:${day}`);
        button.addEventListener("click", () => ctx.onOpenDay(day));
        grid.append(button);
      }
    }
    section.append(title, grid);
    root.append(section);
  }
  return root;
}
