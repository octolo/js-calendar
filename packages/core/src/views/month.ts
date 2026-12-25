import {
  daysIn,
  formatDay,
  monthRange,
  today,
  weekNumber,
} from "@octolo/js-calendar-temporal";
import { eventOnDay, isInfoEvent } from "../model/events.ts";
import { element, focusKey } from "../ui/dom.ts";
import { bindDrop, eventCard } from "./event-card.ts";
import type { ViewContext } from "./types.ts";

function openFromCell(target: EventTarget | null): boolean {
  return !(
    target instanceof Element && target.closest(".jsc-event, .jsc-cell-add")
  );
}

export function monthView(ctx: ViewContext): HTMLElement {
  const grid = element("div", "jsc-month");
  const dates = daysIn(ctx.range),
    month = monthRange(ctx.date, ctx.calendarSystem, ctx.locale),
    current = today(ctx.timeZone);
  const corner = element("div", "jsc-weekday jsc-week-heading", "Sem.");
  corner.dataset.jsoTooltip = "Semaine";
  grid.append(corner);
  for (const d of dates.slice(0, 7)) {
    const weekday = element(
      "div",
      "jsc-weekday",
      formatDay(d, ctx.locale, "gregory", { weekday: "short" }),
    );
    weekday.dataset.jsoTooltip = formatDay(d, ctx.locale, "gregory", {
      weekday: "long",
    });
    grid.append(weekday);
  }
  for (let index = 0; index < dates.length; index++) {
    const day = dates[index];
    if (index % 7 === 0) {
      const week = weekNumber(day, ctx.weekStartsOn);
      const weekButton = element("button", "jsc-week-number", String(week));
      weekButton.type = "button";
      weekButton.dataset.week = String(week);
      weekButton.dataset.day = day;
      weekButton.setAttribute("aria-label", `Voir la semaine ${week}`);
      weekButton.dataset.jsoTooltip = `Semaine ${week}`;
      focusKey(weekButton, `week:${day}`);
      weekButton.addEventListener("click", () => ctx.onOpenWeek(day));
      grid.append(weekButton);
    }
    const cell = element("section", "jsc-cell");
    cell.dataset.day = day;
    cell.dataset.outside = String(day < month.start || day >= month.end);
    cell.dataset.today = String(day === current);
    cell.setAttribute(
      "aria-label",
      formatDay(day, ctx.locale, ctx.calendarSystem),
    );
    const header = element("div", "jsc-cell-header");
    const number = element(
      "button",
      "jsc-day-number",
      formatDay(day, ctx.locale, ctx.calendarSystem, { day: "numeric" }),
    );
    number.type = "button";
    number.setAttribute(
      "aria-label",
      `Voir le ${formatDay(day, ctx.locale, ctx.calendarSystem)}`,
    );
    focusKey(number, `day:${day}`);
    number.addEventListener("click", (event) => {
      event.stopPropagation();
      ctx.onOpenDay(day);
    });
    header.append(number);
    if (ctx.alternateCalendar)
      header.append(
        element(
          "span",
          "jsc-alternate-day",
          formatDay(day, ctx.locale, ctx.alternateCalendar, { day: "numeric" }),
        ),
      );
    if (ctx.canCreate) {
      const add = element("button", "jsc-cell-add", "+");
      add.type = "button";
      add.setAttribute("aria-label", `Ajouter un événement le ${day}`);
      focusKey(add, `create:${day}`);
      add.addEventListener("click", (event) => {
        event.stopPropagation();
        ctx.onCreate(day);
      });
      header.append(add);
    }
    cell.append(header);
    const dayEvents = ctx.events.filter((e) =>
      eventOnDay(e, day, ctx.timeZone),
    );
    const entries = element("div", "jsc-cell-events");
    for (const e of dayEvents.filter((item) => !isInfoEvent(item)))
      entries.append(eventCard(e, ctx));
    cell.append(entries);
    const notes = dayEvents.filter(isInfoEvent);
    if (notes.length) {
      const info = element("div", "jsc-cell-info");
      for (const e of notes) info.append(eventCard(e, ctx));
      cell.append(info);
    }
    cell.addEventListener("click", (event) => {
      if (openFromCell(event.target)) ctx.onOpenDay(day);
    });
    bindDrop(cell, day, ctx);
    grid.append(cell);
  }
  return grid;
}
