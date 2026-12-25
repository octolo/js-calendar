import { formatTime } from "@octolo/js-calendar-temporal";
import type { CalendarEvent } from "../model/types.ts";
import { eventKey, eventSchedule, isInfoEvent } from "../model/events.ts";
import { element, safeColor, focusKey } from "../ui/dom.ts";
import type { ViewContext } from "./types.ts";
export function eventCard(
  event: CalendarEvent,
  ctx: ViewContext,
  mode: "compact" | "detail" = "compact",
): HTMLButtonElement {
  const info = isInfoEvent(event);
  const b = element(
    "button",
    `jsc-event jsc-event-${mode}${info ? " jsc-event-info" : ""}`,
  );
  b.type = "button";
  b.style.setProperty(
    "--jsc-event-color",
    safeColor(event.color ?? ctx.eventColor(event)),
  );
  const schedule = eventSchedule(
    event,
    ctx.locale,
    ctx.timeZone,
    ctx.calendarSystem,
  );
  b.dataset.jsoTooltip = event.title;
  b.dataset.jscTooltipDetail = schedule;
  b.setAttribute("aria-label", `${event.title}, ${schedule}`);
  focusKey(b, eventKey(event));
  const canMove = ctx.canMove(event);
  b.draggable = canMove;
  b.dataset.editable = String(canMove);
  b.addEventListener("click", (original) => ctx.onEvent(event, original));
  if (canMove)
    b.addEventListener("dragstart", (e) => {
      e.dataTransfer?.setData("application/x-jsc-event", eventKey(event));
      if (e.dataTransfer) e.dataTransfer.effectAllowed = "move";
    });
  if (ctx.renderEvent) {
    b.append(ctx.renderEvent(event));
    return b;
  }
  const time = event.allDay
    ? ""
    : formatTime(event.start, ctx.locale, ctx.timeZone);
  if (mode === "compact" && time)
    b.append(element("span", "jsc-event-time", time));
  const content = element("span", "jsc-event-content");
  content.append(element("span", "jsc-event-title", event.title));
  if (mode === "detail") {
    const subtitle = [
      event.type,
      event.location,
      typeof event.company === "string" ? event.company : undefined,
    ]
      .filter(Boolean)
      .join(" · ");
    if (subtitle)
      content.append(element("span", "jsc-event-subtitle", subtitle));
  }
  b.append(content);
  if (!canMove && !info) b.append(element("span", "jsc-event-lock", "🔒"));
  return b;
}
export function bindDrop(node: HTMLElement, day: string, ctx: ViewContext) {
  node.addEventListener("dragover", (e) => {
    if (e.dataTransfer?.types.includes("application/x-jsc-event")) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      node.dataset.dragover = "true";
    }
  });
  node.addEventListener("dragleave", () => delete node.dataset.dragover);
  node.addEventListener("drop", (e) => {
    delete node.dataset.dragover;
    const key = e.dataTransfer?.getData("application/x-jsc-event");
    if (key) {
      e.preventDefault();
      ctx.onMove(key, day);
    }
  });
}
