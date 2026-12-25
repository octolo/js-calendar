import { renderForm, readForm, destroyForm } from "@octolo/js-dynamic-form";
import type { FieldConfig, FormConfig } from "@octolo/js-dynamic-form";
import { createAlertDialog } from "@octolo/js-overlay";
import type { AlertDialog } from "@octolo/js-overlay";
import { mountDateField } from "@octolo/js-calendar-pickers";
import {
  addDays,
  instantToWall,
  wallToInstant,
  formatDay,
  formatTime,
} from "@octolo/js-calendar-temporal";
import type {
  CalendarEvent,
  EventInput,
  Appearance,
  Permission,
  OverlayContent,
} from "../model/types.ts";
import { element } from "../ui/dom.ts";
import { formOptions } from "../ui/fields.ts";
import { overlayAppearance } from "../ui/overlay-appearance.ts";

interface EditorSource {
  id: string;
  label: string;
}

interface EditorOptions {
  event?: CalendarEvent;
  day: string;
  zone: string;
  locale: string;
  calendarSystem: string;
  appearance: Appearance;
  sources?: readonly EditorSource[];
  can: (permission: Permission) => boolean;
  onSave: (input: EventInput) => Promise<unknown>;
  onDelete?: () => Promise<void>;
}

function enhanceDates(
  form: HTMLFormElement,
  appearance: Appearance,
  locale: string,
  calendarSystem: string,
): () => void {
  const cleanups: Array<() => void> = [];
  for (const input of form.querySelectorAll("input[type=date]")) {
    if (!(input instanceof HTMLInputElement)) continue;
    const host =
      input.closest<HTMLElement>("[data-field]") ?? input.parentElement;
    if (!host) continue;
    cleanups.push(
      mountDateField(input, { appearance, locale, calendarSystem }, host),
    );
  }
  return () => {
    for (const cleanup of cleanups) cleanup();
  };
}

export function eventEditor(o: EditorOptions): OverlayContent {
  const e = o.event;
  return {
    title: e ? e.title : "Nouvel événement",
    render(container, close) {
      const editable = !e || o.can("edit"),
        movable = !e || o.can("move"),
        resizable = !e || o.can("resize");
      const saveAllowed = editable || movable || resizable;
      if (e && !saveAllowed) {
        const details = element("div", "jsc-details");
        details.append(
          element(
            "p",
            "",
            `${formatDay(e.allDay ? e.start : instantToWall(e.start, o.zone).slice(0, 10), o.locale, o.calendarSystem)}${e.allDay ? " · Journée" : ` · ${formatTime(e.start, o.locale, o.zone)}`}`,
          ),
        );
        if (e.location) details.append(element("p", "", e.location));
        if (e.description) details.append(element("p", "", e.description));
        details.append(
          element("p", "jsc-muted", "Événement en lecture seule."),
        );
        container.append(details);
        return;
      }
      const allDay = e?.allDay ?? false;
      const initialStart = e
        ? allDay
          ? e.start
          : instantToWall(e.start, o.zone)
        : `${o.day}T09:00`;
      const initialEnd = e
        ? e.end
          ? allDay
            ? e.end
            : instantToWall(e.end, o.zone)
          : ""
        : `${o.day}T10:00`;
      const sources = !e ? (o.sources ?? []) : [];
      const fields: FieldConfig[] = [
        ...(sources.length
          ? [
              {
                type: "field" as const,
                inputType: "select" as const,
                name: "sourceId",
                label: "Calendrier",
                value: sources[0]!.id,
                required: true,
                options: sources.map((source, index) => ({
                  value: source.id,
                  label: source.label,
                  selected: index === 0,
                })),
              },
            ]
          : []),
        {
          type: "field",
          inputType: "text",
          name: "title",
          label: "Titre",
          value: e?.title ?? "",
          required: true,
          readonly: !editable,
        },
        {
          type: "field",
          inputType: "checkbox",
          name: "allDay",
          label: "Journée",
          checkboxLabel: "Journée entière",
          checked: allDay,
          disabled: !movable,
        },
        {
          type: "field",
          inputType: allDay ? "date" : "datetime-local",
          name: "start",
          label: "Début",
          value: initialStart,
          required: true,
          readonly: !movable,
        },
        {
          type: "field",
          inputType: allDay ? "date" : "datetime-local",
          name: "end",
          label: allDay ? "Fin (exclusive)" : "Fin",
          value: initialEnd,
          readonly: !resizable,
        },
        {
          type: "field",
          inputType: "text",
          name: "location",
          label: "Lieu",
          value: e?.location ?? "",
          readonly: !editable,
        },
        {
          type: "field",
          inputType: "textarea",
          name: "description",
          label: "Description",
          value: e?.description ?? "",
          readonly: !editable,
        },
      ];
      const config: FormConfig = {
        name: "event",
        fields: [
          ...fields,
          {
            type: "row",
            class: "jsc-modal-actions",
            fields: [
              ...(e && o.onDelete && o.can("delete")
                ? [
                    {
                      type: "field" as const,
                      inputType: "button" as const,
                      name: "delete",
                      label: "Supprimer",
                      hideLabel: true,
                      value: "Supprimer",
                      class: "jsc-danger",
                    },
                  ]
                : []),
              {
                type: "field",
                inputType: "button",
                name: "cancel",
                label: "Annuler",
                hideLabel: true,
                value: "Annuler",
              },
              {
                type: "field",
                inputType: "submit",
                name: "save",
                label: "Enregistrer",
                hideLabel: true,
                value: "Enregistrer",
              },
            ],
          },
        ],
      };
      const form = renderForm(container, config, formOptions(o.appearance));
      const dates = enhanceDates(
        form,
        o.appearance,
        o.locale,
        o.calendarSystem,
      );
      const status = element("p", "jsc-form-status");
      status.setAttribute("role", "alert");
      container.append(status);
      form.querySelector("[name=cancel]")?.addEventListener("click", close);
      let alert: AlertDialog | undefined;
      form
        .querySelector("[name=delete]")
        ?.addEventListener("click", (event) => {
          const trigger = event.currentTarget;
          if (!(trigger instanceof HTMLElement)) return;
          alert?.destroy();
          alert = createAlertDialog(trigger, {
            title: "Supprimer l’événement",
            description: "Cette action retire l’événement de la source locale.",
            cancelLabel: "Annuler",
            confirmLabel: "Supprimer",
            ...overlayAppearance(o.appearance),
            onConfirm: () => {
              void o.onDelete!()
                .then(close)
                .catch((err) => {
                  status.textContent =
                    err instanceof Error ? err.message : String(err);
                });
            },
          });
          alert.open();
        });
      form.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const save = form.querySelector<HTMLInputElement>("[name=save]");
        if (save) save.disabled = true;
        status.textContent = "";
        try {
          const v = readForm(form);
          const nextAllDay = v.allDay === true;
          const start = String(v.start ?? initialStart),
            end = String(v.end ?? initialEnd);
          const event: EventInput = {
            ...e,
            id:
              e?.id ??
              globalThis.crypto?.randomUUID?.() ??
              `event-${Date.now()}-${Math.random().toString(36).slice(2)}`,
            title: String(v.title ?? e?.title ?? ""),
            start: nextAllDay
              ? start.slice(0, 10)
              : wallToInstant(
                  start.length === 10 ? `${start}T09:00` : start,
                  o.zone,
                ),
            end: end
              ? nextAllDay
                ? end.slice(0, 10)
                : wallToInstant(
                    end.length === 10 ? `${end}T10:00` : end,
                    o.zone,
                  )
              : nextAllDay
                ? addDays(start.slice(0, 10), 1)
                : undefined,
            allDay: nextAllDay,
            location: String(v.location ?? e?.location ?? ""),
            description: String(v.description ?? e?.description ?? ""),
            ...(sources.length
              ? { sourceId: String(v.sourceId ?? sources[0]!.id) }
              : {}),
          };
          await o.onSave(event);
          close();
        } catch (err) {
          status.textContent = err instanceof Error ? err.message : String(err);
          if (save) save.disabled = false;
        }
      });
      return () => {
        alert?.destroy();
        dates();
        destroyForm(form);
      };
    },
  };
}
