import {
  addDays,
  assertDay,
  calendarSupported,
  daysBetween,
  formatDay,
  monthRange,
  rangeInstants,
  shiftMonth,
  shiftYear,
  yearRange,
  timeZoneSupported,
  today,
  instantToWall,
  wallToInstant,
} from "@octolo/js-calendar-temporal";
import type { Day, DayRange } from "@octolo/js-calendar-temporal";
import type {
  Appearance,
  CalendarApi,
  CalendarConfig,
  CalendarEvent,
  EventInput,
  EventProvider,
  EventQuery,
  EventSource,
  RestSourceConfig,
  SearchConfig,
  OverlayContent,
  Permission,
  ViewName,
} from "./model/types.ts";
import {
  assertWeekStartsOn,
  calendarPage,
  normalizeCalendarSystem,
} from "./page.ts";
import type { CalendarPage, CalendarPageQuery } from "./page.ts";
import {
  cloneEventData,
  canEvent,
  canCreateSource,
  eventKey,
  normalizeEvent,
  overlaps,
  sortEvents,
  eventDay,
  eventLastDay,
  adjacentVisibleEvent,
} from "./model/events.ts";
import { MemoryEventProvider } from "./providers/memory.ts";
import { createRestSource, RestEventProvider } from "./providers/rest.ts";
import { SourceStore, type SourceState } from "./state/source-store.ts";
import { EventBus } from "./state/bus.ts";
import { FilterEngine } from "./filter/engine.ts";
import { createTooltipDiscovery } from "@octolo/js-overlay";
import type { TooltipDiscovery } from "@octolo/js-overlay";
import { destroyForm, readForm, renderForm } from "@octolo/js-dynamic-form";
import { element } from "./ui/dom.ts";
import { paintAppearance } from "./ui/appearance.ts";
import {
  filterForm,
  filterLeafKeys,
  formatSyncTime,
  sourceForm,
} from "./ui/filter-panel.ts";
import { FieldBag, buttonField, formOptions } from "./ui/fields.ts";
import { overlayAppearance } from "./ui/overlay-appearance.ts";
import { renderToolbar, renderTools } from "./ui/chrome.ts";
import { yearView } from "./views/year.ts";
import { monthView } from "./views/month.ts";
import { agendaView } from "./views/agenda.ts";
import { timeGridView } from "./views/time-grid.ts";
import type { ViewContext } from "./views/types.ts";
import { OctoloOverlayAdapter } from "./integrations/overlay.ts";
import { eventEditor } from "./integrations/event-editor.ts";
const VIEWS: readonly ViewName[] = ["year", "month", "week", "day", "agenda"];
function isEventSource(
  source: EventSource | RestSourceConfig,
): source is EventSource {
  return "provider" in source;
}
function providerSearchParam(provider: EventProvider): string | undefined {
  const value = (provider as { options?: { searchParam?: unknown } }).options
    ?.searchParam;
  return typeof value === "string" && value ? value : undefined;
}
const SYSTEMS = [
  ["gregory", "Grégorien"],
  ["islamic-umalqura", "Hégirien (Umm al-Qura)"],
  ["islamic-civil", "Hégirien civil"],
  ["chinese", "Chinois"],
  ["hebrew", "Hébraïque"],
  ["persian", "Persan"],
  ["buddhist", "Bouddhiste"],
  ["japanese", "Japonais"],
  ["indian", "Indien"],
  ["ethiopic", "Éthiopien"],
  ["coptic", "Copte"],
  ["roc", "Taïwanais"],
] as const;
export class Calendar implements CalendarApi {
  readonly root: HTMLElement;
  readonly sources: SourceStore;
  readonly filters: FilterEngine;
  readonly ready: Promise<void>;
  #bus = new EventBus();
  #date: Day;
  #view: ViewName;
  #system: string;
  #zone: string;
  #locale: string;
  #appearance: Appearance;
  #agendaDays: number;
  #initialAgendaDays: number;
  #weekStartsOn: number;
  #search = "";
  #searchOpen = false;
  #searchProvider?: RestEventProvider;
  #searchResults?: CalendarEvent[];
  #searchAbort?: AbortController;
  #searchTimer?: ReturnType<typeof setTimeout>;
  #searchSeq = 0;
  #panel?: {
    kind: "sources" | "filters";
    body: HTMLElement;
    form?: HTMLFormElement;
  };
  #panelClose?: () => void;
  #destroyed = false;
  #timer?: ReturnType<typeof setInterval>;
  #local?: MemoryEventProvider;
  #config: CalendarConfig;
  #overlay: NonNullable<CalendarConfig["overlay"]>;
  #status = "";
  #jump = 0;
  #mutationControllers = new Set<AbortController>();
  #mutations = new Set<string>();
  #fields = new FieldBag();
  #tooltips?: TooltipDiscovery;
  constructor(target: HTMLElement, config: CalendarConfig = {}) {
    if (!(target instanceof HTMLElement))
      throw new TypeError("Expected container HTMLElement");
    this.#config = {
      ...config,
      calendarSystem: normalizeCalendarSystem(
        config.calendarSystem ?? "gregory",
      ),
      alternateCalendar: config.alternateCalendar
        ? normalizeCalendarSystem(config.alternateCalendar)
        : undefined,
    };
    this.#zone =
      config.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
    this.#locale = config.locale ?? "fr-FR";
    this.#system = normalizeCalendarSystem(config.calendarSystem ?? "gregory");
    this.#date = config.date ?? today(this.#zone);
    this.#view = config.view ?? "month";
    this.#weekStartsOn = config.weekStartsOn ?? 1;
    this.#initialAgendaDays = this.#agendaDays = config.agendaDays ?? 30;
    this.#appearance = { ...config.appearance };
    assertDay(this.#date);
    if (!VIEWS.includes(this.#view)) throw new TypeError("Unsupported view");
    if (
      !calendarSupported(this.#system) ||
      (config.alternateCalendar &&
        !calendarSupported(normalizeCalendarSystem(config.alternateCalendar)))
    )
      throw new RangeError("Unsupported calendar system");
    if (!timeZoneSupported(this.#zone))
      throw new RangeError("Unsupported time zone");
    new Intl.DateTimeFormat(this.#locale);
    assertWeekStartsOn(this.#weekStartsOn);
    if (
      !Number.isInteger(this.#agendaDays) ||
      this.#agendaDays < 1 ||
      this.#agendaDays > 365
    )
      throw new RangeError("Invalid week or agenda settings");
    this.#searchProvider = this.#createSearchProvider(config.search);
    const sources = [...(config.sources ?? [])].map((source) =>
      isEventSource(source) ? source : createRestSource(source),
    );
    if (config.events || !sources.length) {
      if (sources.some((s) => s.id === "local"))
        throw new Error("Source id local is reserved for config.events");
      this.#local = new MemoryEventProvider(config.events ?? []);
      sources.unshift({
        id: "local",
        label: "Événements locaux",
        provider: this.#local,
        editable: true,
        creatable: true,
        color: "#3976d5",
      });
    }
    this.sources = new SourceStore(sources);
    this.filters = new FilterEngine(config.dimensions ?? [], config.groupBy);
    this.#overlay = config.overlay ?? new OctoloOverlayAdapter();
    this.root = element("div", "jsc-calendar");
    this.root.setAttribute("role", "region");
    this.root.setAttribute("aria-label", "Calendrier");
    paintAppearance(this.root, this.#appearance);
    target.append(this.root);
    this.#render();
    this.ready = this.#load();
    if (
      config.autoRefreshMs &&
      Number.isFinite(config.autoRefreshMs) &&
      config.autoRefreshMs >= 1000
    )
      this.#timer = setInterval(
        () => void this.refresh(),
        config.autoRefreshMs,
      );
  }
  getPage(query: Partial<CalendarPageQuery> = {}): CalendarPage {
    return calendarPage({
      date: query.date ?? this.#date,
      view: query.view ?? query.format ?? this.#view,
      format: query.format ?? query.view ?? this.#view,
      calendarSystem: query.calendarSystem ?? this.#system,
      weekStartsOn: query.weekStartsOn ?? this.#weekStartsOn,
      agendaDays: query.agendaDays ?? this.#agendaDays,
      locale: query.locale ?? this.#locale,
    });
  }
  #createSearchProvider(search?: SearchConfig) {
    if (!search) return undefined;
    if (search.url !== undefined && !search.url)
      throw new TypeError("Invalid search url");
    if (search.param !== undefined && !search.param)
      throw new TypeError("Invalid search param");
    if (
      search.debounceMs !== undefined &&
      (!Number.isFinite(search.debounceMs) || search.debounceMs < 0)
    )
      throw new RangeError("Invalid search debounce");
    if (!search.url) return undefined;
    return new RestEventProvider({
      endpoint: search.url,
      searchParam: search.param ?? "search",
      baseUrl: search.baseUrl,
      range: search.range ?? {},
      params: search.params,
      headers: search.headers,
      credentials: search.credentials,
      fetch: search.fetch,
      map: search.map,
      fields: search.fields,
      pagination: search.itemsPath
        ? { type: "none", itemsPath: search.itemsPath }
        : undefined,
    });
  }
  #providerOptions(provider: EventProvider) {
    return (
      provider as {
        options?: { endpoint?: unknown; searchParam?: unknown };
      }
    ).options;
  }
  #usesRemoteSearch(sourceId: string) {
    const provider = this.sources.states.get(sourceId)?.source.provider;
    if (!provider) return false;
    if (providerSearchParam(provider)) return true;
    return Boolean(
      this.#config.search?.param &&
      typeof this.#providerOptions(provider)?.endpoint === "string",
    );
  }
  #hasRemoteSourceSearch() {
    return [...this.sources.states.values()].some((state) =>
      this.#usesRemoteSearch(state.source.id),
    );
  }
  #clearDedicatedSearch() {
    if (this.#searchTimer) {
      clearTimeout(this.#searchTimer);
      this.#searchTimer = undefined;
    }
    this.#searchSeq++;
    this.#searchAbort?.abort();
    this.#searchAbort = undefined;
    this.#searchResults = undefined;
  }
  #scheduleRemoteSearch(task: () => Promise<void>) {
    const wait = this.#search ? (this.#config.search?.debounceMs ?? 250) : 0;
    if (wait <= 0) {
      void this.#run(task());
      return;
    }
    this.#searchTimer = setTimeout(() => {
      this.#searchTimer = undefined;
      void this.#run(task());
    }, wait);
  }
  async #syncDedicatedSearch() {
    if (this.#searchProvider && this.#view === "agenda" && this.#search)
      await this.#loadDedicatedSearch();
  }
  async #loadDedicatedSearch() {
    if (!this.#searchProvider || !this.#search || this.#destroyed) return;
    this.#searchAbort?.abort();
    const controller = (this.#searchAbort = new AbortController());
    const seq = ++this.#searchSeq;
    try {
      const events = await this.#readSearch(this.#query(), controller.signal);
      if (this.#destroyed || seq !== this.#searchSeq) return;
      this.#searchResults = events;
      this.#status = "";
      this.#changed("filter:change");
    } catch (error) {
      if (
        controller.signal.aborted ||
        this.#destroyed ||
        seq !== this.#searchSeq
      )
        return;
      this.#searchResults = [];
      this.#status = error instanceof Error ? error.message : String(error);
      this.#changed("filter:change");
    }
  }
  async #readSearch(query: EventQuery, signal: AbortSignal) {
    if (!this.#searchProvider) return [];
    const input = await this.#searchProvider.list({ ...query, signal });
    if (!Array.isArray(input))
      throw new TypeError("Provider must return an array");
    const dedup = new Map<string, CalendarEvent>();
    for (const raw of input) {
      const event = normalizeEvent(cloneEventData(raw as EventInput), "search");
      dedup.set(eventKey(event), event);
    }
    return [...dedup.values()]
      .filter((event) =>
        overlaps(event, query, query.timeZone, {
          start: query.instantStart,
          end: query.instantEnd,
        }),
      )
      .sort(sortEvents);
  }
  #range(): DayRange {
    return this.getPage().range;
  }
  #query(range = this.#range()): EventQuery {
    const instants = rangeInstants(range, this.#zone);
    const search =
      this.#view === "agenda" && this.#search ? this.#search : undefined;
    const searchParam = search
      ? (this.#config.search?.param ?? undefined)
      : undefined;
    return {
      ...range,
      timeZone: this.#zone,
      instantStart: instants.start,
      instantEnd: instants.end,
      search,
      searchParam,
    };
  }
  #matchesVisible(event: CalendarEvent) {
    if (!this.filters.matches(event)) return false;
    if (this.#view !== "agenda" || !this.#search) return true;
    if (this.#usesRemoteSearch(event.sourceId)) return true;
    return [
      event.title,
      event.description,
      event.location,
      event.type,
      event.company,
    ]
      .filter(Boolean)
      .join(" ")
      .toLocaleLowerCase(this.#locale)
      .includes(this.#search.toLocaleLowerCase(this.#locale));
  }
  getState() {
    return {
      date: this.#date,
      view: this.#view,
      calendarSystem: this.#system,
      timeZone: this.#zone,
      locale: this.#locale,
      weekStartsOn: this.#weekStartsOn,
      agendaDays: this.#agendaDays,
      search: this.#search,
      range: this.#range(),
      days: this.getPage().days,
      groupBy: this.filters.order,
    };
  }
  getEvents() {
    return this.sources.all(this.#query()).map((e) => cloneEventData(e));
  }
  getVisibleEvents() {
    if (this.#searchProvider && this.#view === "agenda" && this.#search)
      return (this.#searchResults ?? [])
        .filter((event) => this.filters.matches(event))
        .map((event) => cloneEventData(event));
    return this.getEvents().filter((event) => this.#matchesVisible(event));
  }
  on(name: string, listener: (detail: unknown) => void) {
    return this.#bus.on(name, listener);
  }
  #assertLive() {
    if (this.#destroyed) throw new Error("Calendar destroyed");
  }
  #changed(name: string) {
    this.#bus.emit(name, this.getState());
    this.#render();
  }
  async #load(force = false) {
    if (this.#destroyed) return;
    this.#status = "";
    await this.sources.load(this.#query(), () => this.#render(), force);
    if (this.#destroyed) return;
    this.#bus.emit("sources:change", this.getState());
    await this.#syncDedicatedSearch();
  }
  async refresh() {
    this.#assertLive();
    return this.#load(true);
  }
  async setDate(date: Day) {
    this.#assertLive();
    assertDay(date);
    this.#jump++;
    this.#date = date;
    this.#agendaDays = this.#initialAgendaDays;
    this.#changed("date:change");
    await this.#load();
  }
  async setView(view: ViewName) {
    this.#assertLive();
    if (!VIEWS.includes(view)) throw new TypeError("Unsupported view");
    this.#view = view;
    if (view !== "agenda") {
      this.#searchOpen = false;
      this.#clearDedicatedSearch();
    }
    this.#agendaDays = this.#initialAgendaDays;
    this.#changed("view:change");
    await this.#load();
  }
  async #show(view: ViewName, date: Day) {
    this.#assertLive();
    assertDay(date);
    if (!VIEWS.includes(view)) throw new TypeError("Unsupported view");
    const dateChanged = date !== this.#date;
    const viewChanged = view !== this.#view;
    this.#date = date;
    this.#view = view;
    if (view !== "agenda") {
      this.#searchOpen = false;
      this.#clearDedicatedSearch();
    }
    this.#agendaDays = this.#initialAgendaDays;
    if (dateChanged) this.#changed("date:change");
    if (viewChanged) this.#changed("view:change");
    if (!dateChanged && !viewChanged) this.#render();
    await this.#load();
  }
  async setCalendarSystem(system: string) {
    this.#assertLive();
    const next = normalizeCalendarSystem(system);
    if (!calendarSupported(next))
      throw new RangeError("Unsupported calendar system");
    this.#system = next;
    this.#changed("calendar:change");
    await this.#load();
  }
  async setWeekStartsOn(weekStartsOn: number) {
    this.#assertLive();
    assertWeekStartsOn(weekStartsOn);
    this.#weekStartsOn = weekStartsOn;
    this.#changed("week:change");
    await this.#load();
  }
  async setAgendaDays(agendaDays: number) {
    this.#assertLive();
    if (!Number.isInteger(agendaDays) || agendaDays < 1 || agendaDays > 365)
      throw new RangeError("Invalid agenda length");
    this.#initialAgendaDays = this.#agendaDays = agendaDays;
    this.#changed("range:change");
    await this.#load();
  }
  setAlternateCalendar(system: string | undefined) {
    this.#assertLive();
    if (system && !calendarSupported(normalizeCalendarSystem(system)))
      throw new RangeError("Unsupported calendar system");
    this.#config.alternateCalendar = system
      ? normalizeCalendarSystem(system)
      : undefined;
    this.#changed("calendar:change");
  }
  setSearch(search: string) {
    this.#assertLive();
    this.#search = search;
    if (this.#searchTimer) {
      clearTimeout(this.#searchTimer);
      this.#searchTimer = undefined;
    }
    if (this.#searchProvider) {
      if (!search) {
        this.#clearDedicatedSearch();
        this.#changed("filter:change");
        return;
      }
      this.#searchResults = this.#searchResults ?? [];
      this.#changed("filter:change");
      this.#scheduleRemoteSearch(() => this.#loadDedicatedSearch());
      return;
    }
    if (this.#hasRemoteSourceSearch()) {
      this.#changed("filter:change");
      this.#scheduleRemoteSearch(() => this.#load());
      return;
    }
    this.#changed("filter:change");
  }
  async navigate(delta: number) {
    this.#assertLive();
    if (!Number.isInteger(delta)) throw new TypeError("Expected integer delta");
    await this.setDate(this.#shift(delta));
  }
  async goToVisibleEvent(delta: number) {
    this.#assertLive();
    if (delta !== -1 && delta !== 1)
      throw new TypeError("Expected delta -1 or 1");
    const token = ++this.#jump;
    const page = this.#range();
    const horizon = 366;
    const limit = horizon * 10;
    let scanned = 0;
    let cursor = delta > 0 ? page.end : page.start;
    while (scanned < limit && !this.#destroyed && token === this.#jump) {
      const range =
        delta > 0
          ? { start: cursor, end: addDays(cursor, horizon) }
          : { start: addDays(cursor, -horizon), end: cursor };
      let events: CalendarEvent[];
      try {
        events =
          this.#searchProvider && this.#search
            ? (
                await this.#readSearch(
                  this.#query(range),
                  new AbortController().signal,
                )
              ).filter((event) => this.filters.matches(event))
            : (await this.sources.peek(this.#query(range))).filter((event) =>
                this.#matchesVisible(event),
              );
      } catch (error) {
        if (this.#destroyed || token !== this.#jump) return;
        throw error;
      }
      if (this.#destroyed || token !== this.#jump) return;
      const event = adjacentVisibleEvent(events, page, this.#zone, delta);
      if (event) {
        await this.setDate(
          delta > 0
            ? eventDay(event, this.#zone)
            : eventLastDay(event, this.#zone),
        );
        return;
      }
      cursor = delta > 0 ? range.end : range.start;
      scanned += horizon;
    }
  }
  async goToday() {
    this.#assertLive();
    await this.setDate(today(this.#zone));
  }
  async setTimeZone(zone: string) {
    this.#assertLive();
    if (!timeZoneSupported(zone)) throw new RangeError("Unsupported time zone");
    this.#zone = zone;
    this.#changed("timezone:change");
    await this.#load();
  }
  setLocale(locale: string) {
    this.#assertLive();
    new Intl.DateTimeFormat(locale);
    this.#locale = locale;
    this.#changed("locale:change");
  }
  setAppearance(appearance: Appearance) {
    this.#assertLive();
    const next = { ...this.#appearance, ...appearance };
    paintAppearance(this.root, next);
    this.#appearance = next;
    this.#changed("appearance:change");
  }
  setGroupBy(order: string[]) {
    this.#assertLive();
    this.filters.setOrder(order);
    this.#changed("filter:change");
  }
  setFilterLeaves(keys: readonly string[], enabled: boolean) {
    this.#assertLive();
    this.filters.setLeaves(keys, enabled);
    this.#changed("filter:change");
  }
  clearFilters() {
    this.#assertLive();
    this.filters.clear();
    this.#changed("filter:change");
  }
  async setSourceEnabled(id: string, enabled: boolean) {
    this.#assertLive();
    const state = this.sources.states.get(id);
    if (!state) throw new Error("Unknown source");
    state.enabled = enabled;
    this.#changed("source:toggle");
    await this.#load();
  }
  async setEvents(events: EventInput[]) {
    this.#assertLive();
    if (!this.#local) throw new Error("No config.events memory source");
    this.#local.replace(events);
    this.sources.invalidate("local");
    await this.#load();
  }
  #lookup(sourceId: string, id: string) {
    const s = this.sources.states.get(sourceId),
      event = s?.events.find((e) => e.id === id);
    if (!s || !event || !s.enabled || !canEvent(s.source, event, "view"))
      throw new Error("Unknown or inaccessible event in loaded range");
    return { s, event };
  }
  #can(e: CalendarEvent, action: Permission) {
    const s = this.sources.states.get(e.sourceId);
    return !!s && canEvent(s.source, e, action);
  }
  #writable(): EventSource[] {
    return [...this.sources.states.values()]
      .filter((s) => s.enabled && canCreateSource(s.source))
      .map((s) => s.source);
  }
  async #mutate<T>(
    key: string,
    fn: (signal: AbortSignal) => Promise<T>,
  ): Promise<T> {
    this.#assertLive();
    if (this.#mutations.has(key))
      throw new Error("Modification already pending");
    const controller = new AbortController();
    this.#mutations.add(key);
    this.#mutationControllers.add(controller);
    try {
      return await fn(controller.signal);
    } finally {
      this.#mutations.delete(key);
      this.#mutationControllers.delete(controller);
    }
  }
  async addEvent(sourceId: string, input: EventInput): Promise<CalendarEvent> {
    const s = this.sources.states.get(sourceId);
    if (!s?.enabled || !canCreateSource(s.source))
      throw new Error("Source read-only");
    normalizeEvent(input, sourceId);
    return this.#mutate(
      JSON.stringify([sourceId, input.id]),
      async (signal) => {
        const raw = await s.source.provider.create!(input, signal);
        signal.throwIfAborted();
        const e = normalizeEvent(raw, sourceId);
        this.sources.invalidate(sourceId);
        await this.#load();
        this.#bus.emit("event:created", e);
        return e;
      },
    );
  }
  async updateEvent(
    sourceId: string,
    id: string,
    patch: Partial<CalendarEvent>,
    action: "edit" | "move" | "resize" = "edit",
  ): Promise<CalendarEvent> {
    const { s, event } = this.#lookup(sourceId, id);
    if (!s.source.provider.update) throw new Error("Source read-only");
    const clean = { ...patch };
    for (const key of ["id", "sourceId", "permissions"]) delete clean[key];
    const merged = normalizeEvent({ ...event, ...clean }, sourceId);
    const actions = new Set<"edit" | "move" | "resize">();
    const changedStart = merged.start !== event.start,
      changedEnd = merged.end !== event.end;
    if (changedStart) actions.add("move");
    if (changedEnd) {
      const shift =
        event.allDay && merged.allDay
          ? daysBetween(event.start, merged.start)
          : Date.parse(merged.start) - Date.parse(event.start);
      const endShift =
        event.end && merged.end
          ? event.allDay && merged.allDay
            ? daysBetween(event.end, merged.end)
            : Date.parse(merged.end) - Date.parse(event.end)
          : NaN;
      if (!changedStart || shift !== endShift) actions.add("resize");
    }
    if (
      Object.keys(clean).some(
        (k) => !["start", "end"].includes(k) && event[k] !== clean[k],
      )
    )
      actions.add("edit");
    if (!actions.size) return { ...event };
    if (action !== "edit") actions.add(action);
    for (const a of actions)
      if (!canEvent(s.source, event, a))
        throw new Error(`Action non autorisée : ${a}`);
    return this.#mutate(eventKey(event), async (signal) => {
      for (const a of actions) {
        if (
          (await this.#config.hooks?.beforeMutation?.({
            event: cloneEventData(event),
            patch: clean,
            action: a,
            calendar: this,
          })) === false
        )
          throw new Error("Modification refusée par le service hôte");
      }
      signal.throwIfAborted();
      const raw = await s.source.provider.update!(id, clean, signal);
      signal.throwIfAborted();
      const result = normalizeEvent(raw, sourceId);
      if (result.id !== id) throw new Error("Provider changed the event id");
      this.sources.invalidate(sourceId);
      await this.#load();
      this.#bus.emit("event:updated", result);
      return result;
    });
  }
  async removeEvent(sourceId: string, id: string) {
    const { s, event } = this.#lookup(sourceId, id);
    if (!canEvent(s.source, event, "delete") || !s.source.provider.remove)
      throw new Error("Suppression non autorisée");
    return this.#mutate(eventKey(event), async (signal) => {
      if (
        (await this.#config.hooks?.beforeMutation?.({
          event: cloneEventData(event),
          action: "delete",
          calendar: this,
        })) === false
      )
        throw new Error("Suppression refusée par le service hôte");
      signal.throwIfAborted();
      await s.source.provider.remove!(id, signal);
      signal.throwIfAborted();
      this.sources.invalidate(sourceId);
      await this.#load();
      this.#bus.emit("event:deleted", event);
    });
  }
  open(content: OverlayContent) {
    this.#assertLive();
    return this.#overlay.open(content, this.#appearance);
  }
  #closePanel() {
    this.#panelClose?.();
  }
  #destroyPanel() {
    if (this.#panel?.form) destroyForm(this.#panel.form);
    this.#panel = undefined;
    this.#panelClose = undefined;
  }
  #openPanel(kind: "sources" | "filters") {
    this.#closePanel();
    this.#panelClose = this.open({
      title: kind === "sources" ? "Sources" : "Filtres",
      render: (body) => {
        this.#panel = { kind, body };
        this.#paintPanel();
        return () => this.#destroyPanel();
      },
    });
  }
  #paintPanel() {
    const panel = this.#panel;
    if (!panel) return;
    const scroll = panel.body.scrollTop;
    if (panel.form) destroyForm(panel.form);
    panel.body.replaceChildren();
    const config =
      panel.kind === "sources"
        ? sourceForm(this.sources, this.#locale)
        : filterForm(this.filters, this.getEvents());
    const form = renderForm(panel.body, config, formOptions(this.#appearance));
    panel.form = form;
    form.addEventListener("submit", (event) => event.preventDefault());
    form.addEventListener("change", (event) => {
      const target = event.target;
      if (!(target instanceof HTMLSelectElement)) return;
      const values = readForm(form);
      if (panel.kind === "sources" && target.name === "sources") {
        const enabled = new Set(
          Array.isArray(values.sources) ? values.sources.map(String) : [],
        );
        for (const state of this.sources.states.values()) {
          const next = enabled.has(state.source.id);
          if (state.enabled !== next)
            this.#run(this.setSourceEnabled(state.source.id, next));
        }
        return;
      }
      if (target.name === "groupBy") {
        const order = Array.isArray(values.groupBy)
          ? values.groupBy.map(String)
          : [];
        this.setGroupBy(order);
        return;
      }
      if (target.name !== "filters") return;
      const selected = new Set(
        Array.isArray(values.filters) ? values.filters.map(String) : [],
      );
      const leaves = filterLeafKeys(this.filters, this.getEvents());
      this.filters.clear();
      this.filters.setLeaves(
        leaves.filter((key) => !selected.has(key)),
        false,
      );
      this.#changed("filter:change");
    });
    form.addEventListener("click", (event) => {
      const target = event.target;
      if (!(target instanceof HTMLElement)) return;
      const control = target.closest("button, input");
      if (!(control instanceof HTMLElement)) return;
      if (control.getAttribute("name") === "reset-filters") this.clearFilters();
    });
    panel.body.scrollTop = scroll;
  }
  #openSettings(systems: { value: string; label: string }[]) {
    this.open({
      title: "Paramètres du calendrier",
      render: (body) => {
        const bag = new FieldBag();
        const system = bag.mount(
          body,
          {
            type: "field",
            inputType: "select",
            name: "calendar-system",
            label: "Système calendaire",
            value: this.#system,
            options: systems.map((item) => ({
              ...item,
              selected: item.value === this.#system,
            })),
          },
          this.#appearance,
        );
        system.control?.addEventListener("change", () => {
          if (system.control instanceof HTMLSelectElement)
            this.#run(this.setCalendarSystem(system.control.value));
        });
        const zone = bag.mount(
          body,
          {
            type: "field",
            inputType: "timezone",
            name: "time-zone",
            label: "Zone géographique",
            value: this.#zone,
            locale: this.#locale,
          },
          this.#appearance,
        );
        zone.element.addEventListener("change", () => {
          if (zone.control instanceof HTMLInputElement && zone.control.value)
            this.#run(this.setTimeZone(zone.control.value));
        });
        return () => bag.destroy();
      },
    });
  }
  async #eventClick(event: CalendarEvent, originalEvent: Event) {
    this.#bus.emit("event:click", {
      event: cloneEventData(event),
      originalEvent,
    });
    const handled = await this.#config.hooks?.onEventClick?.({
      event: cloneEventData(event),
      originalEvent,
      calendar: this,
      can: (a) => this.#can(event, a),
      open: (c) => this.open(c),
      refresh: () => this.refresh(),
    });
    if (handled === false || this.#destroyed) return;
    this.open(
      eventEditor({
        event,
        day: eventDay(event, this.#zone),
        zone: this.#zone,
        locale: this.#locale,
        calendarSystem: this.#system,
        appearance: this.#appearance,
        can: (a) => this.#can(event, a),
        onSave: async (input) => {
          const patch: Partial<CalendarEvent> = {};
          for (const key of [
            "title",
            "location",
            "description",
            "start",
            "end",
          ] as const) {
            if (
              (key === "title" ||
                key === "location" ||
                key === "description") &&
              !this.#can(event, "edit")
            )
              continue;
            const val = input[key];
            if ((val ?? "") !== (event[key] ?? "")) patch[key] = val as never;
          }
          return this.updateEvent(event.sourceId, event.id, patch);
        },
        onDelete: () => this.removeEvent(event.sourceId, event.id),
      }),
    );
  }
  #create(day: Day) {
    const sources = this.#writable();
    if (!sources.length || this.#config.allowCreate === false) return;
    this.open(
      eventEditor({
        day,
        zone: this.#zone,
        locale: this.#locale,
        calendarSystem: this.#system,
        appearance: this.#appearance,
        sources: sources.map((source) => ({
          id: source.id,
          label: source.label,
        })),
        can: () => true,
        onSave: (input) => {
          const sourceId = input.sourceId ?? sources[0]!.id;
          if (!sources.some((source) => source.id === sourceId))
            throw new Error("Source read-only");
          return this.addEvent(sourceId, input);
        },
      }),
    );
  }
  async #move(key: string, day: Day) {
    const e = this.getEvents().find((event) => eventKey(event) === key);
    if (!e || !this.#can(e, "move")) return;
    const delta = daysBetween(eventDay(e, this.#zone), day);
    if (!delta) return;
    let start: string, end: string | undefined;
    if (e.allDay) {
      start = addDays(e.start, delta);
      end = e.end ? addDays(e.end, delta) : undefined;
    } else {
      const wall = instantToWall(e.start, this.#zone);
      start = wallToInstant(`${day}${wall.slice(10)}`, this.#zone);
      end = e.end
        ? new Date(
            Date.parse(start) + (Date.parse(e.end) - Date.parse(e.start)),
          ).toISOString()
        : undefined;
    }
    await this.updateEvent(e.sourceId, e.id, { start, end }, "move");
  }
  #run(promise: Promise<unknown>) {
    void promise.catch((error) => {
      if (this.#destroyed) return;
      this.#status = error instanceof Error ? error.message : String(error);
      this.#render();
      this.#bus.emit("error", error);
    });
  }
  #shift(delta: number) {
    return this.#view === "year"
      ? shiftYear(this.#date, delta, this.#system)
      : this.#view === "month"
        ? shiftMonth(this.#date, delta, this.#system)
        : addDays(
            this.#date,
            delta *
              (this.#view === "week"
                ? 7
                : this.#view === "agenda"
                  ? this.#agendaDays
                  : 1),
          );
  }
  #navigate(delta: number) {
    this.#run(this.setDate(this.#shift(delta)));
  }
  #syncControl(states: SourceState[]) {
    const loading = states.filter((s) => s.status === "loading").length,
      errors = states.filter((s) => s.status === "error").length,
      synced = states
        .filter((s) => s.enabled && s.lastLoaded)
        .map((s) => s.lastLoaded!);
    const text =
      this.#status ||
      (loading
        ? "Synchronisation…"
        : errors
          ? `${errors} source(s) en erreur`
          : synced.length
            ? `Dernière synchro : ${formatSyncTime(Math.max(...synced), this.#locale)}`
            : "Jamais synchronisé");
    const tone = errors || this.#status ? "jsc-source-error" : "jsc-muted";
    if (this.#config.showTools === false) return element("span", tone, text);
    const host = element("div", tone);
    const field = buttonField(this.#fields, host, this.#appearance, {
      name: "refresh",
      label: "Relancer la synchronisation",
      value: text,
      className: "jsc-footer-sync",
      disabled: loading > 0,
      onClick: () => this.#run(this.refresh()),
    });
    if (field.control)
      field.control.dataset.jsoTooltip = "Relancer la synchronisation";
    return host;
  }
  #render() {
    if (this.#destroyed) return;
    const focused =
      document.activeElement instanceof HTMLElement &&
      this.root.contains(document.activeElement)
        ? document.activeElement.dataset.jscFocus
        : undefined;
    const oldScroll = this.root.querySelector(".jsc-view-scroll");
    const top = oldScroll?.scrollTop ?? 0,
      left = oldScroll?.scrollLeft ?? 0;
    this.#tooltips?.destroy();
    this.#tooltips = undefined;
    this.#fields.destroy();
    this.#fields = new FieldBag();
    const range = this.#range(),
      all = this.getEvents(),
      visible = this.getVisibleEvents();
    this.root.dir =
      this.#config.direction && this.#config.direction !== "auto"
        ? this.#config.direction
        : /^(ar|he|fa|ur)(-|$)/i.test(this.#locale)
          ? "rtl"
          : "ltr";
    const main = element("div", "jsc-main");
    if (this.#config.showToolbar !== false) {
      const systemOptions = SYSTEMS.filter(([id]) => calendarSupported(id)).map(
        ([value, label]) => ({ value: String(value), label: String(label) }),
      );
      if (!systemOptions.some((x) => x.value === this.#system))
        systemOptions.push({ value: this.#system, label: this.#system });
      main.append(
        renderToolbar({
          appearance: this.#appearance,
          bag: this.#fields,
          period:
            this.#view === "year"
              ? yearRange(this.#date, this.#system, this.#locale).label
              : this.#view === "month"
                ? monthRange(this.#date, this.#system, this.#locale).label
                : this.#view === "day"
                  ? formatDay(this.#date, this.#locale, this.#system)
                  : `${formatDay(range.start, this.#locale, this.#system, { day: "numeric", month: "short" })} – ${formatDay(addDays(range.end, -1), this.#locale, this.#system, { day: "numeric", month: "short", year: "numeric" })}`,
          date: this.#date,
          dateLabel: formatDay(this.#date, this.#locale, this.#system),
          locale: this.#locale,
          calendarSystem: this.#system,
          weekStartsOn: this.#weekStartsOn,
          view: this.#view,
          canCreate:
            this.#writable().length > 0 && this.#config.allowCreate !== false,
          onPrev: () => this.#navigate(-1),
          onNext: () => this.#navigate(1),
          onPrevEvent: () => this.#run(this.goToVisibleEvent(-1)),
          onNextEvent: () => this.#run(this.goToVisibleEvent(1)),
          onDate: (value) => this.#run(this.setDate(value)),
          onView: (v) => this.#run(this.setView(v)),
          onCreate: () => this.#create(this.#date),
          onSettings: () => this.#openSettings(systemOptions),
          onSources:
            this.#config.showFilters !== false
              ? () => this.#openPanel("sources")
              : undefined,
          onFilters:
            this.#config.showFilters !== false
              ? () => this.#openPanel("filters")
              : undefined,
          search: this.#search,
          onSearch:
            this.#view === "agenda"
              ? (value) => this.setSearch(value)
              : undefined,
          searchOpen: this.#view === "agenda" && this.#searchOpen,
          onSearchOpen:
            this.#view === "agenda"
              ? () => {
                  this.#searchOpen = true;
                  this.#render();
                  this.root
                    .querySelector<HTMLInputElement>('input[name="search"]')
                    ?.focus();
                }
              : undefined,
          onSearchClose: () => {
            this.#searchOpen = false;
            if (this.#search) this.setSearch("");
            else this.#render();
            this.root
              .querySelector<HTMLElement>('[data-jsc-focus="search-toggle"]')
              ?.focus();
          },
        }),
      );
    }
    const shell = element("div", "jsc-shell");
    const work = element("div", "jsc-work");
    if (this.#config.showToolbar === false) {
      const showTools = this.#config.showTools !== false;
      const showPanels = this.#config.showFilters !== false;
      if (showTools || showPanels)
        work.append(
          renderTools({
            appearance: this.#appearance,
            bag: this.#fields,
            search: this.#search,
            onSearch:
              showTools && this.#view === "agenda"
                ? (value) => this.setSearch(value)
                : undefined,
            onSources: showPanels
              ? () => this.#openPanel("sources")
              : undefined,
            onFilters: showPanels
              ? () => this.#openPanel("filters")
              : undefined,
          }),
        );
    }
    const scroll = element("div", "jsc-view-scroll");
    const ctx: ViewContext = {
      date: this.#date,
      range,
      view: this.#view,
      calendarSystem: this.#system,
      alternateCalendar: this.#config.alternateCalendar,
      locale: this.#locale,
      timeZone: this.#zone,
      weekStartsOn: this.#weekStartsOn,
      events: visible,
      maxAgendaDays: this.#agendaDays,
      appearance: this.#appearance,
      fields: this.#fields,
      canMove: (e) => this.#can(e, "move"),
      eventColor: (e) =>
        this.sources.states.get(e.sourceId)?.source.color ?? "#3976d5",
      canCreate:
        this.#writable().length > 0 && this.#config.allowCreate !== false,
      renderEvent: this.#config.renderEvent,
      onEvent: (e, original) => this.#run(this.#eventClick(e, original)),
      onCreate: (day) => this.#create(day),
      onOpenDay: (day) => this.#run(this.#show("day", day)),
      onOpenWeek: (day) => this.#run(this.#show("week", day)),
      onOpenMonth: (day) => this.#run(this.#show("month", day)),
      onMove: (key, day) => this.#run(this.#move(key, day)),
      onMore: () => {
        this.#agendaDays = Math.min(365, this.#agendaDays + 30);
        this.#changed("range:change");
        this.#run(this.#load());
      },
    };
    scroll.append(
      this.#view === "year"
        ? yearView(ctx)
        : this.#view === "month"
          ? monthView(ctx)
          : this.#view === "agenda"
            ? agendaView(ctx)
            : timeGridView(ctx),
    );
    work.append(scroll);
    shell.append(work);
    main.append(shell);
    const footer = element("footer", "jsc-footer");
    footer.setAttribute("aria-live", "polite");
    const states = [...this.sources.states.values()];
    footer.append(
      element(
        "span",
        "",
        `${visible.length} / ${all.length} événements · ${this.#zone}`,
      ),
    );
    footer.append(this.#syncControl(states));
    main.append(footer);
    this.root.replaceChildren(main);
    this.#tooltips = createTooltipDiscovery(this.root, {
      ...overlayAppearance(this.#appearance),
      wrapLabels: true,
      padding: "0.7rem 0.9rem",
      getContent: (target) => {
        const label = target.getAttribute("data-jso-tooltip") ?? "";
        const detail = target.dataset.jscTooltipDetail;
        return detail ? { label, detail } : label;
      },
    });
    scroll.scrollTop = top;
    scroll.scrollLeft = left;
    if (focused) {
      const next = [
        ...this.root.querySelectorAll<HTMLElement>("[data-jsc-focus]"),
      ].find((x) => x.dataset.jscFocus === focused);
      next?.focus({ preventScroll: true });
      if (next instanceof HTMLInputElement && next.type === "search")
        next.setSelectionRange(next.value.length, next.value.length);
    }
    this.#paintPanel();
  }
  destroy() {
    if (this.#destroyed) return;
    this.#destroyed = true;
    this.sources.abort();
    this.#clearDedicatedSearch();
    for (const controller of this.#mutationControllers) controller.abort();
    if (this.#timer) clearInterval(this.#timer);
    this.#overlay.destroy();
    this.#tooltips?.destroy();
    this.#fields.destroy();
    this.#bus.clear();
    this.root.remove();
  }
}
export function createCalendar(
  target: HTMLElement,
  config: CalendarConfig = {},
): Calendar {
  return new Calendar(target, config);
}
