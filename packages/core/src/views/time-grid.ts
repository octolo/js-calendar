import { daysIn, formatDay, formatTime } from "@octolo/js-calendar-temporal";
import { eventOnDay, isInfoEvent } from "../model/events.ts";
import { element, focusKey } from "../ui/dom.ts";
import { eventCard, bindDrop } from "./event-card.ts";
import { layoutTimedEvents } from "./time-layout.ts";
import type { ViewContext } from "./types.ts";

const DAY_MINUTES = 24 * 60;

/** Hour grid: timed events span their duration, overlaps share the day column. */
export function timeGridView(ctx: ViewContext): HTMLElement {
  const days = daysIn(ctx.range);
  const table = element("div", "jsc-time-grid");
  table.style.setProperty("--jsc-day-count", String(days.length));
  table.dataset.days = String(days.length);
  table.append(element("div", "jsc-time-label", ""));
  for (const day of days) {
    const head = element("div", "jsc-time-head");
    const label = formatDay(day, ctx.locale, ctx.calendarSystem, {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
    if (days.length > 1) {
      const dayButton = element("button", "jsc-time-day-button", label);
      dayButton.type = "button";
      dayButton.dataset.day = day;
      dayButton.setAttribute(
        "aria-label",
        `Voir le ${formatDay(day, ctx.locale, ctx.calendarSystem)}`,
      );
      dayButton.dataset.jsoTooltip = formatDay(
        day,
        ctx.locale,
        ctx.calendarSystem,
      );
      focusKey(dayButton, `day:${day}`);
      dayButton.addEventListener("click", () => ctx.onOpenDay(day));
      head.append(dayButton);
    } else {
      head.textContent = label;
      head.dataset.jsoTooltip = formatDay(day, ctx.locale, ctx.calendarSystem);
    }
    if (ctx.canCreate) {
      const add = element("button", "jsc-cell-add", "+");
      add.type = "button";
      add.setAttribute("aria-label", `Ajouter le ${day}`);
      focusKey(add, `create:${day}`);
      add.addEventListener("click", () => ctx.onCreate(day));
      head.append(add);
    }
    table.append(head);
  }
  table.append(element("div", "jsc-time-label", "Journée"));
  for (const day of days) {
    const cell = element("div", "jsc-time-cell");
    const allDay = ctx.events.filter(
      (item) => item.allDay && eventOnDay(item, day, ctx.timeZone),
    );
    const entries = element("div", "jsc-time-events");
    for (const event of allDay.filter((item) => !isInfoEvent(item)))
      entries.append(eventCard(event, ctx));
    cell.append(entries);
    const notes = allDay.filter(isInfoEvent);
    if (notes.length) {
      const info = element("div", "jsc-time-info");
      for (const event of notes) info.append(eventCard(event, ctx));
      cell.append(info);
    }
    bindDrop(cell, day, ctx);
    table.append(cell);
  }
  const hours = element("div", "jsc-time-hours");
  for (let hour = 0; hour < 24; hour++)
    hours.append(
      element("div", "jsc-time-label", `${String(hour).padStart(2, "0")}:00`),
    );
  table.append(hours);
  for (const day of days) {
    const column = element("div", "jsc-time-day");
    column.dataset.day = day;
    for (let hour = 0; hour < 24; hour++)
      column.append(element("div", "jsc-time-slot"));
    for (const item of layoutTimedEvents(ctx.events, day, ctx.timeZone)) {
      const card = eventCard(item.event, ctx, "detail");
      card.classList.add("jsc-time-event");
      card.style.top = `${(item.start / DAY_MINUTES) * 100}%`;
      card.style.height = `${((item.end - item.start) / DAY_MINUTES) * 100}%`;
      if (days.length > 1 && item.columns > 1) {
        const inset = item.column * 20;
        card.style.insetInlineStart = `${inset}%`;
        card.style.width = `${100 - inset}%`;
        card.style.zIndex = String(1 + item.column);
      } else {
        card.style.insetInlineStart = `calc(${item.column} * 100% / ${item.columns})`;
        card.style.width = `calc(100% / ${item.columns})`;
      }
      if (item.event.end)
        card.append(
          element(
            "small",
            "jsc-time-end",
            `${formatTime(item.event.start, ctx.locale, ctx.timeZone)} – ${formatTime(item.event.end, ctx.locale, ctx.timeZone)}`,
          ),
        );
      column.append(card);
    }
    bindDrop(column, day, ctx);
    table.append(column);
  }
  return table;
}
