import { createDatePopover } from "@octolo/js-calendar-pickers";
import type { FieldServiceActionDetail } from "@octolo/js-dynamic-form";
import type { Appearance, ViewName } from "../model/types.ts";
import { element, focusKey } from "./dom.ts";
import { buttonField, FieldBag } from "./fields.ts";

const PANEL_ICONS = {
  sources:
    '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.1 14.2 5.2 8 8.3 1.8 5.2Z"/><path d="M2.2 8.05 8 10.95 13.8 8.05"/><path d="M2.2 10.7 8 13.6 13.8 10.7"/></svg>',
  filters:
    '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.1 3h11.8L9.15 8.35v4.15L6.85 14V8.35Z"/></svg>',
  search:
    '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.2"/><path d="M10.2 10.2 13.6 13.6"/></svg>',
} as const;

const VIEWS: [ViewName, string][] = [
  ["year", "Année"],
  ["month", "Mois"],
  ["week", "Semaine"],
  ["day", "Jour"],
  ["agenda", "Agenda"],
];

function tooltip(node: HTMLElement | null | undefined, text: string) {
  if (node) node.dataset.jsoTooltip = text;
}

function tooltipServices(root: HTMLElement) {
  for (const button of root.querySelectorAll("[data-field-service-action]")) {
    if (button instanceof HTMLElement)
      tooltip(button, button.getAttribute("aria-label") ?? "");
  }
}

function namedSelect(
  bag: FieldBag,
  host: HTMLElement,
  appearance: Appearance,
  options: {
    name: string;
    label: string;
    value: string;
    focus: string;
    items: { value: string; label: string }[];
    services?: {
      type: "button";
      name: string;
      title: string;
      position?: "left" | "right";
      icon: { text: string };
    }[];
    onChange: (value: string) => void;
    onAction?: (action: string) => void;
  },
) {
  const field = bag.mount(
    host,
    {
      type: "field",
      inputType: "select",
      name: options.name,
      label: options.label,
      hideLabel: true,
      value: options.value,
      options: options.items.map((item) => ({
        ...item,
        selected: item.value === options.value,
      })),
      services: options.services,
    },
    appearance,
    options.focus,
  );
  field.control?.setAttribute("aria-label", options.label);
  tooltip(field.control, options.label);
  field.control?.addEventListener("change", () => {
    if (field.control instanceof HTMLSelectElement)
      options.onChange(field.control.value);
  });
  if (options.onAction)
    field.element.addEventListener("jdf-service-action", (event) => {
      const detail = (event as CustomEvent<FieldServiceActionDetail>).detail;
      options.onAction?.(detail.action);
    });
  return field;
}

export function renderToolbar(options: {
  appearance: Appearance;
  bag: FieldBag;
  period: string;
  date: string;
  dateLabel: string;
  locale: string;
  calendarSystem: string;
  weekStartsOn: number;
  view: ViewName;
  canCreate: boolean;
  onPrev: () => void;
  onNext: () => void;
  onPrevEvent: () => void;
  onNextEvent: () => void;
  onDate: (value: string) => void;
  onView: (view: ViewName) => void;
  onCreate: () => void;
  onSettings: () => void;
  onSources?: () => void;
  onFilters?: () => void;
  search?: string;
  onSearch?: (value: string) => void;
  searchOpen?: boolean;
  onSearchOpen?: () => void;
  onSearchClose?: () => void;
}): HTMLElement {
  if (options.searchOpen && options.onSearch && options.onSearchClose)
    return renderSearchToolbar(options);
  const toolbar = element("header", "jsc-toolbar");
  const nav = element("div", "jsc-nav");
  const date = buttonField(options.bag, nav, options.appearance, {
    name: "goto-date",
    label: "Choisir une date",
    value: options.period,
    className: "jsc-period-button",
    services: [
      {
        type: "button",
        name: "prev-event",
        title: "Événement précédent",
        position: "left",
        icon: { text: "«" },
      },
      {
        type: "button",
        name: "prev",
        title: "Précédent",
        position: "left",
        icon: { text: "‹" },
      },
      {
        type: "button",
        name: "next",
        title: "Suivant",
        position: "right",
        icon: { text: "›" },
      },
      {
        type: "button",
        name: "next-event",
        title: "Événement suivant",
        position: "right",
        icon: { text: "»" },
      },
    ],
    onClick: () => undefined,
  });
  if (date.control) {
    date.control.setAttribute(
      "aria-label",
      `Choisir une date, ${options.period}`,
    );
    date.control.setAttribute("aria-haspopup", "dialog");
    tooltip(date.control, options.dateLabel);
    const picker = createDatePopover(date.control, {
      appearance: options.appearance,
      locale: options.locale,
      calendarSystem: options.calendarSystem,
      weekStartsOn: options.weekStartsOn,
      value: options.date,
      onChange: options.onDate,
    });
    options.bag.onCleanup(() => picker.destroy());
  }
  date.element.addEventListener("jdf-service-action", (event) => {
    const action = (event as CustomEvent<FieldServiceActionDetail>).detail
      .action;
    if (action === "prev") options.onPrev();
    else if (action === "next") options.onNext();
    else if (action === "prev-event") options.onPrevEvent();
    else if (action === "next-event") options.onNextEvent();
  });
  tooltipServices(date.element);
  const start = element("div", "jsc-toolbar-start");
  start.append(nav);
  toolbar.append(start);
  const viewHost = element("div", "jsc-toolbar-view");
  namedSelect(options.bag, viewHost, options.appearance, {
    name: "view",
    label: "Vue",
    value: options.view,
    focus: "view",
    items: VIEWS.map(([value, label]) => ({ value, label })),
    onChange: (value) => options.onView(value as ViewName),
  });
  toolbar.append(viewHost);
  const controls = element("div", "jsc-toolbar-controls");
  appendPanelButtons(controls, options);
  if (options.view === "agenda" && options.onSearchOpen) {
    const searchButton = toolbarButton(
      controls,
      "search-toggle",
      "Rechercher des événements",
      options.onSearchOpen,
      { svg: PANEL_ICONS.search },
    );
    searchButton.setAttribute("aria-expanded", "false");
  }
  if (options.canCreate)
    toolbarButton(
      controls,
      "create",
      "Ajouter un événement",
      options.onCreate,
      {
        text: "+",
      },
    );
  toolbarButton(
    controls,
    "settings",
    "Paramètres du calendrier",
    options.onSettings,
    { text: "⚙" },
  );
  toolbar.append(controls);
  return toolbar;
}

function renderSearchToolbar(options: {
  appearance: Appearance;
  bag: FieldBag;
  search?: string;
  onSearch?: (value: string) => void;
  onSearchClose?: () => void;
}): HTMLElement {
  const toolbar = element("header", "jsc-toolbar");
  toolbar.dataset.searching = "";
  toolbar.append(
    renderSearch(options.bag, options.appearance, {
      search: options.search ?? "",
      onSearch: options.onSearch!,
      onSearchClose: options.onSearchClose,
    }),
  );
  toolbarButton(
    toolbar,
    "search-close",
    "Fermer la recherche",
    options.onSearchClose!,
    { text: "×" },
  );
  return toolbar;
}

function renderSearch(
  bag: FieldBag,
  appearance: Appearance,
  options: {
    search: string;
    onSearch: (value: string) => void;
    onSearchClose?: () => void;
  },
): HTMLElement {
  const host = element("div", "jsc-toolbar-search");
  const search = bag.mount(
    host,
    {
      type: "field",
      inputType: "search",
      name: "search",
      label: "Rechercher des événements",
      hideLabel: true,
      placeholder: "Rechercher…",
      value: options.search,
    },
    appearance,
    "search",
  );
  search.control?.setAttribute("aria-label", "Rechercher des événements");
  search.control?.addEventListener("input", () => {
    if (search.control instanceof HTMLInputElement)
      options.onSearch(search.control.value);
  });
  search.control?.addEventListener("keydown", (event) => {
    if (event instanceof KeyboardEvent && event.key === "Escape")
      options.onSearchClose?.();
  });
  return host;
}

export function renderTools(options: {
  appearance: Appearance;
  bag: FieldBag;
  search?: string;
  onSearch?: (value: string) => void;
  onSources?: () => void;
  onFilters?: () => void;
}): HTMLElement {
  const strip = element("div", "jsc-tools");
  if (options.onSearch)
    strip.append(
      renderSearch(options.bag, options.appearance, {
        search: options.search ?? "",
        onSearch: options.onSearch,
      }),
    );
  appendPanelButtons(strip, options);
  return strip;
}

function appendPanelButtons(
  host: HTMLElement,
  options: { onSources?: () => void; onFilters?: () => void },
) {
  if (options.onSources)
    toolbarButton(host, "sources", "Sources", options.onSources, {
      svg: PANEL_ICONS.sources,
    });
  if (options.onFilters)
    toolbarButton(host, "filters", "Filtres", options.onFilters, {
      svg: PANEL_ICONS.filters,
    });
}

function toolbarButton(
  host: HTMLElement,
  name: string,
  label: string,
  onClick: () => void,
  icon: { svg?: string; text?: string },
) {
  const button = element("button", "jsc-toolbar-icon", icon.text);
  button.type = "button";
  button.setAttribute("aria-label", label);
  if (icon.svg) button.innerHTML = icon.svg;
  tooltip(button, label);
  focusKey(button, name);
  button.addEventListener("click", onClick);
  host.append(button);
  return button;
}
