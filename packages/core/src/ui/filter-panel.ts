import type {
  FieldOption,
  FormConfig,
  FormNode,
} from "@octolo/js-dynamic-form";
import type { FilterEngine, FilterNode } from "../filter/engine.ts";
import type { SourceStore } from "../state/source-store.ts";
import type { CalendarEvent } from "../model/types.ts";
import { canCreateSource } from "../model/events.ts";

const SOURCE_STATUS: Record<string, string> = {
  loading: "Chargement…",
  error: "Erreur",
  disabled: "Désactivée",
  idle: "En attente",
};

export function formatSyncTime(at: number, locale: string) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "medium",
  }).format(at);
}

export function sourceForm(store: SourceStore, locale = "fr-FR"): FormConfig {
  return {
    name: "calendar-sources",
    fields: [
      {
        type: "field",
        inputType: "select",
        name: "sources",
        label: "Sources",
        hideLabel: true,
        multiple: true,
        appearance: "toggles",
        options: [...store.states.values()].map((state) => ({
          value: state.source.id,
          label: state.source.label,
          selected: state.enabled,
          help: [
            state.error ??
              (state.lastLoaded
                ? formatSyncTime(state.lastLoaded, locale)
                : (SOURCE_STATUS[state.status] ?? state.status)),
            canCreateSource(state.source)
              ? "Création possible"
              : "Lecture seule",
          ].join(" · "),
          color: state.source.color,
        })),
      },
    ],
  };
}

export function filterForm(
  engine: FilterEngine,
  events: CalendarEvent[],
): FormConfig {
  const fields: FormNode[] = [];
  if (!engine.order.length) return { name: "calendar-filters", fields };
  fields.push({
    type: "field",
    inputType: "button",
    name: "reset-filters",
    label: "Réinitialiser",
    hideLabel: true,
    value: "Réinitialiser",
  });
  fields.push({
    type: "field",
    inputType: "select",
    name: "groupBy",
    label: "Regroupement",
    multiple: true,
    appearance: "order",
    options: engine.order.map((id) => ({
      value: id,
      label: engine.dimensions.get(id)!.label,
      selected: true,
    })),
  });
  const tree = engine.tree(events);
  fields.push({
    type: "field",
    inputType: "select",
    name: "filters",
    label: "Catégories",
    multiple: true,
    appearance: "tree",
    help: tree.length ? undefined : "Aucune catégorie sur cette période.",
    options: treeOptions(tree, engine),
  });
  return { name: "calendar-filters", fields };
}

function treeOptions(nodes: FilterNode[], engine: FilterEngine): FieldOption[] {
  return [...nodes]
    .sort((a, b) => a.label.localeCompare(b.label))
    .map((node) => {
      const children = treeOptions([...node.children.values()], engine);
      if (!children.length) {
        const value = node.leaves[0] ?? node.id;
        return {
          value,
          label: node.label,
          count: node.eventIds.size,
          selected: engine.isEnabled(value),
        };
      }
      return {
        value: node.id,
        label: node.label,
        count: node.eventIds.size,
        children,
      };
    });
}

export function filterLeafKeys(
  engine: FilterEngine,
  events: CalendarEvent[],
): string[] {
  const keys = new Set<string>();
  const walk = (nodes: FilterNode[]) => {
    for (const node of nodes) {
      if (node.children.size) walk([...node.children.values()]);
      else for (const key of node.leaves) keys.add(key);
    }
  };
  walk(engine.tree(events));
  return [...keys];
}
