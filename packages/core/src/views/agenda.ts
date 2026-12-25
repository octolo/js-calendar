import { formatDay, formatTime, daysIn } from "@octolo/js-calendar-temporal";
import {
  eventDay,
  eventLastDay,
  eventOnDay,
  isInfoEvent,
  sortEvents,
} from "../model/events.ts";
import type { CalendarEvent } from "../model/types.ts";
import { element } from "../ui/dom.ts";
import { buttonField } from "../ui/fields.ts";
import { eventCard } from "./event-card.ts";
import { layoutTimedEvents, type TimedPlacement } from "./time-layout.ts";
import type { ViewContext } from "./types.ts";

interface AgendaSlot {
  item: TimedPlacement;
  row: number;
  rowSpan: number;
}

function clusters(placed: TimedPlacement[]): TimedPlacement[][] {
  const groups: TimedPlacement[][] = [];
  let index = 0;
  while (index < placed.length) {
    let clusterEnd = placed[index].end;
    let next = index + 1;
    while (next < placed.length && placed[next].start < clusterEnd) {
      clusterEnd = Math.max(clusterEnd, placed[next].end);
      next++;
    }
    groups.push(placed.slice(index, next));
    index = next;
  }
  return groups;
}

function overlaps(a: TimedPlacement, b: TimedPlacement): boolean {
  return a.start < b.end && b.start < a.end;
}

/** Pack a cluster into the fewest columns, stacking events that reuse a column. */
function packCluster(cluster: TimedPlacement[]): {
  columns: number;
  slots: AgendaSlot[];
} {
  const columns = Math.max(1, cluster[0]?.columns ?? 1);
  const taken: boolean[][] = [];
  const slots: AgendaSlot[] = [];
  for (const item of cluster) {
    let row = 0;
    while (taken[row]?.[item.column]) row++;
    taken[row] ??= Array.from({ length: columns }, () => false);
    taken[row][item.column] = true;
    slots.push({ item, row, rowSpan: 1 });
  }
  for (const slot of slots) {
    const last = Math.max(
      slot.row,
      ...slots
        .filter((other) => overlaps(slot.item, other.item))
        .map((other) => other.row),
    );
    slot.rowSpan = last - slot.row + 1;
  }
  return { columns, slots };
}

function agendaTime(event: CalendarEvent, ctx: ViewContext): HTMLElement {
  const first = eventDay(event, ctx.timeZone);
  const last = eventLastDay(event, ctx.timeZone);
  const spansDays = last > first;
  const time = element(
    "div",
    "jsc-agenda-time",
    event.allDay
      ? spansDays
        ? formatDay(first, ctx.locale, ctx.calendarSystem, {
            day: "numeric",
            month: "short",
          })
        : "Journée"
      : formatTime(event.start, ctx.locale, ctx.timeZone),
  );
  if (event.allDay && spansDays)
    time.append(
      element(
        "small",
        "",
        formatDay(last, ctx.locale, ctx.calendarSystem, {
          day: "numeric",
          month: "short",
        }),
      ),
    );
  else if (event.end && !event.allDay)
    time.append(
      element("small", "", formatTime(event.end, ctx.locale, ctx.timeZone)),
    );
  return time;
}

function agendaRow(event: CalendarEvent, ctx: ViewContext): HTMLElement {
  const row = element("div", "jsc-agenda-row");
  row.append(agendaTime(event, ctx), eventCard(event, ctx, "detail"));
  return row;
}

export function agendaView(ctx: ViewContext): HTMLElement {
  const root = element("div", "jsc-agenda");
  let count = 0;
  for (const day of daysIn(ctx.range)) {
    const events = ctx.events
      .filter((event) => eventOnDay(event, day, ctx.timeZone))
      .sort(sortEvents);
    if (!events.length) continue;
    const section = element("section", "jsc-agenda-day");
    const header = element(
      "h3",
      "jsc-agenda-heading",
      formatDay(day, ctx.locale, ctx.calendarSystem),
    );
    header.append(element("span", "jsc-muted", `${events.length}`));
    section.append(header);
    for (const event of events.filter(
      (item) => item.allDay && !isInfoEvent(item),
    )) {
      count++;
      section.append(agendaRow(event, ctx));
    }
    const placed = layoutTimedEvents(
      events.filter((item) => !item.allDay && !isInfoEvent(item)),
      day,
      ctx.timeZone,
    );
    for (const cluster of clusters(placed)) {
      if (cluster.length === 1) {
        count++;
        section.append(agendaRow(cluster[0].event, ctx));
        continue;
      }
      const packed = packCluster(cluster);
      const group = element("div", "jsc-agenda-cluster");
      group.style.setProperty("--jsc-agenda-columns", String(packed.columns));
      group.dataset.columns = String(packed.columns);
      for (const slot of packed.slots) {
        count++;
        const cell = element("div", "jsc-agenda-slot jsc-agenda-row");
        cell.style.gridColumn = String(slot.item.column + 1);
        cell.style.gridRow = `${slot.row + 1} / span ${slot.rowSpan}`;
        cell.append(
          agendaTime(slot.item.event, ctx),
          eventCard(slot.item.event, ctx, "detail"),
        );
        group.append(cell);
      }
      section.append(group);
    }
    for (const event of events.filter(isInfoEvent)) {
      count++;
      section.append(agendaRow(event, ctx));
    }
    root.append(section);
  }
  if (!count)
    root.append(
      element(
        "div",
        "jsc-empty",
        "Aucun événement pour cette période et ces filtres.",
      ),
    );
  if (ctx.maxAgendaDays < 365)
    buttonField(ctx.fields, root, ctx.appearance, {
      name: "agenda-more",
      label: "Afficher 30 jours de plus",
      className: "jsc-more",
      onClick: ctx.onMore,
    });
  return root;
}
