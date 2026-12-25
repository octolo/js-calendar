import { instantToWall } from "@octolo/js-calendar-temporal";
import { eventOnDay } from "../model/events.ts";
import type { CalendarEvent } from "../model/types.ts";

const DAY_MINUTES = 24 * 60;
const OPEN_DURATION = 30;
const MIN_DURATION = 15;

export interface TimedPlacement {
  event: CalendarEvent;
  start: number;
  end: number;
  column: number;
  columns: number;
}

function wallMinutes(instant: string, zone: string): number {
  const wall = instantToWall(instant, zone);
  return Number(wall.slice(11, 13)) * 60 + Number(wall.slice(14, 16));
}

function timedBounds(
  event: CalendarEvent,
  day: string,
  zone: string,
): { start: number; end: number } | null {
  if (event.allDay || !eventOnDay(event, day, zone)) return null;
  const startDay = instantToWall(event.start, zone).slice(0, 10);
  const start = startDay < day ? 0 : wallMinutes(event.start, zone);
  let end = DAY_MINUTES;
  if (event.end && event.end > event.start) {
    const endDay = instantToWall(event.end, zone).slice(0, 10);
    if (endDay < day) return null;
    if (endDay === day) end = wallMinutes(event.end, zone);
  } else if (!event.end) {
    end = Math.min(DAY_MINUTES, start + OPEN_DURATION);
  }
  if (end <= start) end = Math.min(DAY_MINUTES, start + MIN_DURATION);
  return { start, end };
}

/** Place timed events on a day column by wall-clock start and duration. */
export function layoutTimedEvents(
  events: CalendarEvent[],
  day: string,
  zone: string,
): TimedPlacement[] {
  const placed: TimedPlacement[] = events
    .flatMap((event) => {
      const bounds = timedBounds(event, day, zone);
      return bounds ? [{ event, ...bounds, column: 0, columns: 1 }] : [];
    })
    .sort(
      (a, b) =>
        a.start - b.start ||
        b.end - a.end ||
        a.event.title.localeCompare(b.event.title),
    );
  let index = 0;
  while (index < placed.length) {
    let clusterEnd = placed[index].end;
    let next = index + 1;
    while (next < placed.length && placed[next].start < clusterEnd) {
      clusterEnd = Math.max(clusterEnd, placed[next].end);
      next++;
    }
    const columnEnds: number[] = [];
    for (let cursor = index; cursor < next; cursor++) {
      let column = columnEnds.findIndex((end) => end <= placed[cursor].start);
      if (column < 0) {
        column = columnEnds.length;
        columnEnds.push(placed[cursor].end);
      } else columnEnds[column] = placed[cursor].end;
      placed[cursor].column = column;
    }
    const columns = Math.max(1, columnEnds.length);
    for (let cursor = index; cursor < next; cursor++)
      placed[cursor].columns = columns;
    index = next;
  }
  return placed;
}
