// packages/core/src/calendar.ts
import {
  addDays as addDays5,
  assertDay as assertDay3,
  calendarSupported as calendarSupported2,
  daysBetween,
  formatDay as formatDay8,
  monthRange as monthRange4,
  rangeInstants as rangeInstants2,
  shiftMonth,
  shiftYear,
  yearRange as yearRange3,
  timeZoneSupported,
  today as today3,
  instantToWall as instantToWall4,
  wallToInstant as wallToInstant2
} from "@octolo/js-calendar-temporal";

// packages/core/src/page.ts
import {
  addDays,
  assertDay,
  calendarSupported,
  daysIn,
  formatDay,
  monthGrid,
  monthRange,
  startOfWeek,
  yearRange
} from "@octolo/js-calendar-temporal";
var VIEWS = ["year", "month", "week", "day", "agenda"];
function normalizeCalendarSystem(system) {
  if (system === "gregorian" || system === "gregorien") return "gregory";
  return system;
}
function assertWeekStartsOn(weekStartsOn) {
  if (!Number.isInteger(weekStartsOn) || weekStartsOn < 0 || weekStartsOn > 6)
    throw new RangeError("weekStartsOn must be an integer from 0 to 6");
}
function viewOf(query) {
  if (query.view && query.format && query.view !== query.format)
    throw new TypeError("view and format must match");
  const view = query.view ?? query.format ?? "month";
  if (!VIEWS.includes(view)) throw new TypeError("Unsupported view");
  return view;
}
function calendarPage(query) {
  assertDay(query.date);
  const view = viewOf(query);
  const calendarSystem = normalizeCalendarSystem(
    query.calendarSystem ?? "gregory"
  );
  if (!calendarSupported(calendarSystem))
    throw new RangeError("Unsupported calendar system");
  const weekStartsOn = query.weekStartsOn ?? 1;
  assertWeekStartsOn(weekStartsOn);
  const agendaDays = query.agendaDays ?? 30;
  if (!Number.isInteger(agendaDays) || agendaDays < 1 || agendaDays > 365)
    throw new RangeError("Invalid agenda length");
  const locale = query.locale ?? "fr-FR";
  new Intl.DateTimeFormat(locale);
  const month = monthRange(query.date, calendarSystem, locale);
  const year = yearRange(query.date, calendarSystem, locale);
  let range;
  if (view === "year") {
    range = { start: year.start, end: year.end };
  } else if (view === "month") {
    range = monthGrid(query.date, calendarSystem, weekStartsOn, locale).visible;
  } else if (view === "week") {
    const start = startOfWeek(query.date, weekStartsOn);
    range = { start, end: addDays(start, 7) };
  } else {
    range = {
      start: query.date,
      end: addDays(query.date, view === "agenda" ? agendaDays : 1)
    };
  }
  const label = view === "year" ? year.label : view === "month" ? month.label : view === "day" ? formatDay(query.date, locale, calendarSystem) : `${formatDay(range.start, locale, calendarSystem, {
    day: "numeric",
    month: "short"
  })} \u2013 ${formatDay(addDays(range.end, -1), locale, calendarSystem, {
    day: "numeric",
    month: "short",
    year: "numeric"
  })}`;
  return {
    date: query.date,
    view,
    format: view,
    calendarSystem,
    weekStartsOn,
    agendaDays,
    month: { start: month.start, end: month.end },
    range,
    days: daysIn(range),
    label
  };
}

// packages/core/src/model/events.ts
import {
  addDays as addDays2,
  assertDay as assertDay2,
  civilDay,
  formatDay as formatDay2,
  formatTime,
  instantToWall,
  isDay,
  rangeInstants
} from "@octolo/js-calendar-temporal";
var OFFSET = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/i;
function timed(value) {
  if (typeof value !== "string" || !OFFSET.test(value) || !isDay(value.slice(0, 10)) || Number(value.slice(11, 13)) > 23 || !Number.isFinite(Date.parse(value)))
    throw new TypeError("Timed events require ISO timestamps with offset");
  return new Date(value).toISOString();
}
function eventKey(event) {
  return JSON.stringify([event.sourceId, event.id]);
}
function normalizeEvent(raw, sourceId) {
  if (!raw || typeof raw !== "object" || raw.id == null || String(raw.id) === "")
    throw new TypeError("Event id is required");
  if (typeof raw.title !== "string")
    throw new TypeError("Event title must be a string");
  if (raw.allDay !== void 0 && typeof raw.allDay !== "boolean")
    throw new TypeError("allDay must be a boolean");
  if (raw.display !== void 0 && raw.display !== "event" && raw.display !== "info")
    throw new TypeError("display must be event or info");
  const allDay = raw.allDay ?? isDay(raw.start);
  let start, end;
  if (allDay) {
    assertDay2(raw.start);
    start = raw.start;
    end = raw.end ?? addDays2(start, 1);
    assertDay2(end);
    if (end <= start)
      throw new RangeError("All-day end is exclusive and must follow start");
  } else {
    start = timed(raw.start);
    end = raw.end ? timed(raw.end) : void 0;
    if (end && end < start) throw new RangeError("End must not precede start");
  }
  return {
    ...raw,
    id: String(raw.id),
    sourceId,
    title: raw.title,
    start,
    end,
    allDay
  };
}
function overlaps(event, range, zone, instants = rangeInstants(range, zone)) {
  if (event.allDay)
    return event.start < range.end && (event.end ?? addDays2(event.start, 1)) > range.start;
  const end = event.end ?? event.start;
  return event.start < instants.end && (end === event.start ? end >= instants.start : end > instants.start);
}
function eventOnDay(event, day, zone) {
  return overlaps(event, { start: day, end: addDays2(day, 1) }, zone);
}
function eventDay(event, zone) {
  return event.allDay ? event.start : civilDay(event.start, zone);
}
function adjacentVisibleEvent(events, range, zone, delta) {
  const ranked = events.filter((event) => !overlaps(event, range, zone)).filter(
    (event) => delta > 0 ? eventDay(event, zone) >= range.end : eventLastDay(event, zone) < range.start
  ).sort((a, b) => {
    const left = delta > 0 ? eventDay(a, zone) : eventLastDay(a, zone);
    const right = delta > 0 ? eventDay(b, zone) : eventLastDay(b, zone);
    return delta > 0 ? left.localeCompare(right) || sortEvents(a, b) : right.localeCompare(left) || sortEvents(b, a);
  });
  return ranked[0];
}
function eventLastDay(event, zone) {
  if (event.allDay) return addDays2(event.end ?? addDays2(event.start, 1), -1);
  const start = civilDay(event.start, zone);
  if (!event.end || event.end <= event.start) return start;
  const endDay = civilDay(event.end, zone);
  if (instantToWall(event.end, zone).slice(11, 16) === "00:00") {
    const previous = addDays2(endDay, -1);
    return previous < start ? start : previous;
  }
  return endDay;
}
function civilLabel(day, locale, calendarSystem) {
  return formatDay2(day, locale, calendarSystem, {
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}
function isInfoEvent(event) {
  return event.display === "info";
}
function eventSchedule(event, locale, zone, calendarSystem = "gregory") {
  const start = eventDay(event, zone), end = eventLastDay(event, zone);
  if (end > start) {
    if (event.allDay)
      return `${civilLabel(start, locale, calendarSystem)} \u2013 ${civilLabel(end, locale, calendarSystem)}`;
    return `${civilLabel(start, locale, calendarSystem)} ${formatTime(event.start, locale, zone)} \u2013 ${civilLabel(end, locale, calendarSystem)} ${formatTime(event.end, locale, zone)}`;
  }
  if (event.allDay) return "Journ\xE9e";
  const from = formatTime(event.start, locale, zone);
  return event.end ? `${from} \u2013 ${formatTime(event.end, locale, zone)}` : from;
}
function sortEvents(a, b) {
  return a.start.localeCompare(b.start) || a.title.localeCompare(b.title) || eventKey(a).localeCompare(eventKey(b));
}
function canEvent(source, event, action) {
  const s = source.permissions?.[action], e = event.permissions?.[action];
  if (s === false || e === false || source.permissions?.view === false || event.permissions?.view === false)
    return false;
  if (action === "view") return true;
  if (action === "respond") return e === true;
  if (!source.editable || !source.provider[action === "delete" ? "remove" : action === "duplicate" ? "create" : "update"])
    return false;
  if (action === "move" || action === "resize")
    return source.permissions?.edit !== false && event.permissions?.edit !== false;
  if (action === "delete" || action === "duplicate") {
    if (source.permissions?.edit === false && s !== true) return false;
    if (event.permissions?.edit === false && e !== true) return false;
  }
  return true;
}
function canCreateSource(source) {
  if (source.display === "info") return false;
  if (!source.provider.create) return false;
  if (source.permissions?.edit === false) return false;
  if (source.creatable === false) return false;
  if (source.creatable === true) return true;
  return source.editable === true;
}
function cloneEventData(data) {
  try {
    return structuredClone(data);
  } catch {
    return JSON.parse(JSON.stringify(data));
  }
}
function mapEventFields(raw, fields) {
  if (!raw || typeof raw !== "object")
    throw new TypeError("Event payload must be an object");
  const event = { ...raw };
  for (const [key, path] of Object.entries(fields)) {
    if (!path) throw new TypeError(`Invalid field path for ${key}`);
    event[key] = readField(raw, path);
  }
  return event;
}
function readField(object, path) {
  let value = object;
  for (const key of path.split(".")) {
    if (!value || typeof value !== "object" || !Object.hasOwn(value, key) || ["__proto__", "constructor", "prototype"].includes(key))
      return void 0;
    value = value[key];
  }
  return value;
}

// packages/core/src/providers/memory.ts
var MemoryEventProvider = class {
  #events = /* @__PURE__ */ new Map();
  constructor(events = []) {
    this.replace(events);
  }
  replace(events) {
    const next = /* @__PURE__ */ new Map();
    for (const e of events) {
      const n = normalizeEvent(e, "memory");
      if (next.has(n.id)) throw new Error(`Duplicate id: ${n.id}`);
      next.set(n.id, cloneEventData(e));
    }
    this.#events = next;
  }
  list(query) {
    return [...this.#events.values()].filter(
      (e) => overlaps(normalizeEvent(e, "memory"), query, query.timeZone, {
        start: query.instantStart,
        end: query.instantEnd
      })
    ).map((e) => cloneEventData(e));
  }
  create(event) {
    const n = normalizeEvent(event, "memory");
    if (this.#events.has(n.id)) throw new Error("Duplicate id");
    this.#events.set(n.id, cloneEventData(event));
    return cloneEventData(event);
  }
  update(id, patch) {
    const previous = this.#events.get(id);
    if (!previous) throw new Error("Unknown event");
    const next = { ...previous, ...patch, id };
    normalizeEvent(next, "memory");
    this.#events.set(id, cloneEventData(next));
    return cloneEventData(next);
  }
  remove(id) {
    if (!this.#events.delete(id)) throw new Error("Unknown event");
  }
};

// packages/core/src/providers/rest.ts
function createRestSource(config) {
  const endpoint = config.endpoint ?? config.url;
  if (!config.id || !endpoint)
    throw new TypeError("REST source requires id and url");
  return {
    id: config.id,
    label: config.label,
    color: config.color,
    enabled: config.enabled,
    editable: config.editable,
    permissions: config.permissions,
    cacheMs: config.cacheMs,
    display: config.display,
    creatable: config.creatable,
    provider: new RestEventProvider({
      endpoint,
      searchUrl: config.searchUrl,
      baseUrl: config.baseUrl,
      range: config.range,
      pagination: config.pagination ?? (config.itemsPath ? { type: "none", itemsPath: config.itemsPath } : void 0),
      params: config.params,
      headers: config.headers,
      credentials: config.credentials,
      fetch: config.fetch,
      map: config.map,
      searchParam: config.searchParam,
      fields: config.fields
    })
  };
}
var RestEventProvider = class {
  constructor(options) {
    this.options = options;
  }
  options;
  async list(query) {
    const o = this.options, p = o.pagination ?? { type: "none" }, limit = p.pageSize ?? 100, max = p.maxPages ?? 100;
    if (!Number.isSafeInteger(limit) || limit < 1 || !Number.isSafeInteger(max) || max < 1)
      throw new RangeError("Invalid pagination limits");
    const base = new URL(
      query.search && o.searchUrl ? o.searchUrl : o.endpoint,
      o.baseUrl ?? (typeof document !== "undefined" ? document.baseURI : void 0)
    );
    if (!["http:", "https:"].includes(base.protocol))
      throw new TypeError("REST requires HTTP(S)");
    const url = new URL(base);
    Object.entries(o.params ?? {}).forEach(
      ([k, v]) => url.searchParams.set(k, v)
    );
    if (o.range) {
      url.searchParams.set(
        o.range.startParam ?? "from",
        o.range.format === "instant" ? query.instantStart : query.start
      );
      url.searchParams.set(
        o.range.endParam ?? "to",
        o.range.format === "instant" ? query.instantEnd : query.end
      );
    }
    const searchParam = o.searchParam ?? query.searchParam;
    if (searchParam && query.search)
      url.searchParams.set(searchParam, query.search);
    let nextUrl = url, page = p.firstPage ?? 1, offset = 0, cursor;
    const seen = /* @__PURE__ */ new Set(), events = [];
    for (let i = 0; i < max && nextUrl; i++) {
      query.signal?.throwIfAborted();
      const request = new URL(nextUrl);
      if (p.type !== "none" && p.type !== "next")
        request.searchParams.set(p.limitParam ?? "limit", String(limit));
      if (p.type === "page")
        request.searchParams.set(p.pageParam ?? "page", String(page));
      if (p.type === "offset")
        request.searchParams.set(p.offsetParam ?? "offset", String(offset));
      if (p.type === "cursor" && cursor !== void 0)
        request.searchParams.set(p.cursorParam ?? "cursor", cursor);
      if (seen.has(request.href)) throw new Error("Pagination loop detected");
      seen.add(request.href);
      const response = await (o.fetch ?? fetch)(request, {
        signal: query.signal,
        headers: o.headers,
        credentials: o.credentials ?? "same-origin"
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const json = await response.json();
      const rows = p.itemsPath ? readField(json, p.itemsPath) : json;
      if (!Array.isArray(rows))
        throw new TypeError("Response items are not an array");
      events.push(
        ...rows.map((raw) => {
          const mapped = o.fields ? mapEventFields(raw, o.fields) : raw;
          return o.map ? o.map(mapped) : mapped;
        })
      );
      if (p.type === "none") return events;
      if (p.type === "next" || p.type === "cursor") {
        const next = readField(json, p.nextPath ?? "next");
        if (next == null || next === "") return events;
        if (typeof next !== "string" && typeof next !== "number")
          throw new TypeError("Invalid pagination continuation");
        if (p.type === "cursor") {
          cursor = String(next);
          nextUrl = url;
        } else {
          nextUrl = new URL(String(next), request);
          if (nextUrl.origin !== base.origin)
            throw new Error("Cross-origin pagination link refused");
        }
      } else {
        const total = p.totalPath ? Number(readField(json, p.totalPath)) : NaN;
        const pages = p.totalPagesPath ? Number(readField(json, p.totalPagesPath)) : NaN;
        if (Number.isFinite(total) && events.length >= total) return events;
        if (p.type === "page" && Number.isFinite(pages) && page - (p.firstPage ?? 1) + 1 >= pages)
          return events;
        if (!rows.length || !Number.isFinite(total) && !Number.isFinite(pages) && rows.length < limit)
          return events;
        if (p.type === "page") page++;
        else offset += rows.length;
        nextUrl = url;
      }
    }
    throw new Error(`Pagination incomplete (maxPages=${max})`);
  }
};

// packages/core/src/state/source-store.ts
var SourceStore = class {
  states;
  #controller;
  #peek;
  #generation = 0;
  constructor(sources) {
    this.states = new Map(
      sources.map((source) => [
        source.id,
        {
          source,
          enabled: source.enabled !== false,
          status: source.enabled === false ? "disabled" : "idle",
          events: [],
          cache: /* @__PURE__ */ new Map()
        }
      ])
    );
    if (this.states.size !== sources.length || sources.some((s) => !s.id))
      throw new Error("Source ids must be nonempty and unique");
    if (sources.some(
      (source) => source.display !== void 0 && source.display !== "event" && source.display !== "info"
    ))
      throw new TypeError("display must be event or info");
  }
  invalidate(id) {
    for (const state of this.states.values())
      if (!id || state.source.id === id) state.cache.clear();
  }
  abort() {
    this.#generation++;
    this.#controller?.abort();
    this.#peek?.abort();
  }
  #abortLoad() {
    this.#generation++;
    this.#controller?.abort();
  }
  async peek(query) {
    this.#peek?.abort();
    const controller = this.#peek = new AbortController();
    const key = JSON.stringify([
      query.start,
      query.end,
      query.timeZone,
      query.search ?? "",
      query.searchParam ?? ""
    ]);
    const batches = await Promise.all(
      [...this.states.values()].map(async (state) => {
        if (!state.enabled) return [];
        const cache = state.cache.get(key), ttl = state.source.cacheMs ?? 3e4;
        if (cache && Date.now() - cache.at < ttl) return cache.events;
        try {
          const events = await this.#read(state, query, controller.signal);
          if (controller.signal.aborted)
            throw new DOMException("Aborted", "AbortError");
          state.cache.set(key, { events, at: Date.now() });
          if (state.cache.size > 12)
            state.cache.delete(state.cache.keys().next().value);
          return events;
        } catch (error) {
          if (controller.signal.aborted) throw error;
          return [];
        }
      })
    );
    if (controller.signal.aborted)
      throw new DOMException("Aborted", "AbortError");
    return [...this.states.values()].flatMap(
      (state, index) => state.enabled ? (batches[index] ?? []).filter(
        (event) => canEvent(state.source, event, "view") && overlaps(event, query, query.timeZone, {
          start: query.instantStart,
          end: query.instantEnd
        })
      ) : []
    ).sort(sortEvents);
  }
  async #read(state, query, signal) {
    const input = await state.source.provider.list({ ...query, signal });
    if (!Array.isArray(input))
      throw new TypeError("Provider must return an array");
    const dedup = /* @__PURE__ */ new Map();
    for (const raw of input) {
      const event = normalizeEvent(
        cloneEventData(raw),
        state.source.id
      );
      if (event.display === void 0 && state.source.display)
        event.display = state.source.display;
      dedup.set(eventKey(event), event);
    }
    return [...dedup.values()].filter(
      (event) => overlaps(event, query, query.timeZone, {
        start: query.instantStart,
        end: query.instantEnd
      })
    );
  }
  all(query) {
    return [...this.states.values()].filter((s) => s.enabled).flatMap(
      (s) => s.events.filter(
        (e) => canEvent(s.source, e, "view") && overlaps(e, query, query.timeZone, {
          start: query.instantStart,
          end: query.instantEnd
        })
      )
    ).sort(sortEvents);
  }
  async load(query, notify, force = false) {
    this.#abortLoad();
    const generation = this.#generation, controller = this.#controller = new AbortController();
    const key = JSON.stringify([
      query.start,
      query.end,
      query.timeZone,
      query.search ?? "",
      query.searchParam ?? ""
    ]);
    await Promise.all(
      [...this.states.values()].map(async (state) => {
        if (!state.enabled) {
          state.status = "disabled";
          return;
        }
        const cache = state.cache.get(key), ttl = state.source.cacheMs ?? 3e4;
        if (!force && cache && Date.now() - cache.at < ttl) {
          state.events = cache.events;
          state.status = "ready";
          state.error = void 0;
          return;
        }
        state.events = cache?.events ?? [];
        state.status = "loading";
        state.error = void 0;
        notify();
        try {
          const events = await this.#read(state, query, controller.signal);
          if (controller.signal.aborted || generation !== this.#generation)
            return;
          state.events = events;
          state.status = "ready";
          state.lastLoaded = Date.now();
          state.cache.set(key, { events: state.events, at: state.lastLoaded });
          if (state.cache.size > 12)
            state.cache.delete(state.cache.keys().next().value);
        } catch (error) {
          if (controller.signal.aborted || generation !== this.#generation)
            return;
          state.status = "error";
          state.error = error instanceof Error ? error.message : String(error);
        }
        if (generation === this.#generation) notify();
      })
    );
    if (generation === this.#generation) notify();
  }
};

// packages/core/src/state/bus.ts
var EventBus = class {
  #listeners = /* @__PURE__ */ new Map();
  on(name, listener) {
    const set = this.#listeners.get(name) ?? /* @__PURE__ */ new Set();
    set.add(listener);
    this.#listeners.set(name, set);
    return () => set.delete(listener);
  }
  emit(name, detail) {
    for (const listener of this.#listeners.get(name) ?? []) {
      try {
        listener(detail);
      } catch (error) {
        console.error(`Calendar listener failed (${name})`, error);
      }
    }
  }
  clear() {
    this.#listeners.clear();
  }
};

// packages/core/src/filter/engine.ts
var MISSING = "\0missing";
function keysFor(event, dim) {
  const raw = dim.get ? dim.get(event) : readField(event, dim.field ?? dim.id);
  const values = (Array.isArray(raw) ? raw : [raw]).filter((v) => v !== null && v !== void 0 && v !== "").map(String);
  return values.length ? [...new Set(values)] : [MISSING];
}
function leafKey(pairs) {
  return JSON.stringify([...pairs].sort(([a], [b]) => a.localeCompare(b)));
}
var FilterEngine = class {
  dimensions;
  #order;
  #excluded = /* @__PURE__ */ new Set();
  constructor(dimensions = [], order) {
    this.dimensions = new Map(dimensions.map((d) => [d.id, d]));
    if (this.dimensions.size !== dimensions.length)
      throw new Error("Duplicate dimension id");
    this.#order = dimensions.map((d) => d.id);
    if (order) this.setOrder(order);
  }
  get order() {
    return [...this.#order];
  }
  setOrder(order) {
    if (order.length !== this.dimensions.size || new Set(order).size !== order.length || order.some((x) => !this.dimensions.has(x)))
      throw new Error("groupBy must be a permutation of all dimensions");
    this.#order = [...order];
  }
  combinations(event) {
    let combos = [[]];
    for (const id of this.#order) {
      const values = keysFor(event, this.dimensions.get(id));
      if (combos.length * values.length > 4096)
        throw new RangeError("Too many filter combinations on one event");
      combos = combos.flatMap(
        (group) => values.map((v) => [...group, [id, v]])
      );
    }
    return combos;
  }
  matches(event) {
    return this.combinations(event).some(
      (c) => !this.#excluded.has(leafKey(c))
    );
  }
  isEnabled(key) {
    return !this.#excluded.has(key);
  }
  setLeaves(keys, enabled) {
    for (const key of keys)
      enabled ? this.#excluded.delete(key) : this.#excluded.add(key);
  }
  clear() {
    this.#excluded.clear();
  }
  getExcluded() {
    return [...this.#excluded];
  }
  tree(events) {
    const root = /* @__PURE__ */ new Map();
    for (const event of events) {
      for (const pairs of this.combinations(event)) {
        const leaf = leafKey(pairs);
        let nodes = root;
        for (const [id, value] of pairs) {
          const key = JSON.stringify([id, value]);
          let node = nodes.get(key);
          if (!node) {
            const d = this.dimensions.get(id);
            node = {
              id: key,
              label: value === MISSING ? "Non renseign\xE9" : d.values?.[value] ?? value,
              leaves: [],
              eventIds: /* @__PURE__ */ new Set(),
              children: /* @__PURE__ */ new Map()
            };
            nodes.set(key, node);
          }
          if (!node.leaves.includes(leaf)) node.leaves.push(leaf);
          node.eventIds.add(eventKey(event));
          nodes = node.children;
        }
      }
    }
    return [...root.values()].sort((a, b) => a.label.localeCompare(b.label));
  }
};

// packages/core/src/calendar.ts
import { createTooltipDiscovery } from "@octolo/js-overlay";
import { destroyForm as destroyForm2, readForm as readForm2, renderForm as renderForm2 } from "@octolo/js-dynamic-form";

// packages/core/src/ui/dom.ts
function element(tag, className = "", text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== void 0) node.textContent = text;
  return node;
}
function safeColor(value, fallback = "#4573ac") {
  return typeof value === "string" && CSS.supports("color", value) ? value : fallback;
}
function focusKey(node, key) {
  node.dataset.jscFocus = key;
  return node;
}

// packages/core/src/ui/appearance.ts
import { applyAppearance, applySurfaceColors } from "@octolo/js-ui";
var cssVars = {
  cellGap: "--jsc-cell-gap",
  accentColor: "--jsc-accent"
};
var defaultAppearance = { theme: "default", size: "normal", colorScheme: "auto" };
function paintAppearance(root, appearance) {
  root.classList.add("jsc-surface");
  for (const name of [
    "--jsc-custom-radius",
    "--jsc-custom-border-width",
    "--jsc-custom-bg",
    "--jsc-custom-color",
    ...Object.values(cssVars),
    "--jsc-cell-radius",
    "--jsc-cell-border",
    "--jsc-event-radius",
    "--jsc-event-border"
  ])
    root.style.removeProperty(name);
  applyAppearance(root, {
    ...defaultAppearance,
    theme: appearance.theme ?? defaultAppearance.theme,
    size: appearance.size ?? defaultAppearance.size,
    colorScheme: appearance.colorScheme ?? defaultAppearance.colorScheme,
    radius: appearance.radius,
    borderWidth: appearance.borderWidth,
    prefix: "jsc"
  });
  applySurfaceColors(
    root,
    { background: appearance.themeColor, color: appearance.themeTextColor },
    "jsc"
  );
  for (const [key, variable] of Object.entries(cssVars)) {
    const value = appearance[key];
    if (typeof value === "string" && CSS.supports(key === "accentColor" ? "color" : "gap", value))
      root.style.setProperty(variable, value);
  }
  for (const [kind, config] of [
    ["cell", appearance.cells],
    ["event", appearance.events]
  ]) {
    if (config?.radius !== void 0) {
      if (!CSS.supports("border-radius", config.radius))
        throw new TypeError("Invalid radius");
      root.style.setProperty(`--jsc-${kind}-radius`, config.radius);
    }
    if (config?.borderWidth !== void 0) {
      if (!CSS.supports("border-width", config.borderWidth))
        throw new TypeError("Invalid border");
      root.style.setProperty(`--jsc-${kind}-border`, config.borderWidth);
    }
  }
}

// packages/core/src/ui/filter-panel.ts
var SOURCE_STATUS = {
  loading: "Chargement\u2026",
  error: "Erreur",
  disabled: "D\xE9sactiv\xE9e",
  idle: "En attente"
};
function formatSyncTime(at, locale) {
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "short",
    timeStyle: "medium"
  }).format(at);
}
function sourceForm(store, locale = "fr-FR") {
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
            state.error ?? (state.lastLoaded ? formatSyncTime(state.lastLoaded, locale) : SOURCE_STATUS[state.status] ?? state.status),
            canCreateSource(state.source) ? "Cr\xE9ation possible" : "Lecture seule"
          ].join(" \xB7 "),
          color: state.source.color
        }))
      }
    ]
  };
}
function filterForm(engine, events) {
  const fields = [];
  if (!engine.order.length) return { name: "calendar-filters", fields };
  fields.push({
    type: "field",
    inputType: "button",
    name: "reset-filters",
    label: "R\xE9initialiser",
    hideLabel: true,
    value: "R\xE9initialiser"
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
      label: engine.dimensions.get(id).label,
      selected: true
    }))
  });
  const tree = engine.tree(events);
  fields.push({
    type: "field",
    inputType: "select",
    name: "filters",
    label: "Cat\xE9gories",
    multiple: true,
    appearance: "tree",
    help: tree.length ? void 0 : "Aucune cat\xE9gorie sur cette p\xE9riode.",
    options: treeOptions(tree, engine)
  });
  return { name: "calendar-filters", fields };
}
function treeOptions(nodes, engine) {
  return [...nodes].sort((a, b) => a.label.localeCompare(b.label)).map((node) => {
    const children = treeOptions([...node.children.values()], engine);
    if (!children.length) {
      const value = node.leaves[0] ?? node.id;
      return {
        value,
        label: node.label,
        count: node.eventIds.size,
        selected: engine.isEnabled(value)
      };
    }
    return {
      value: node.id,
      label: node.label,
      count: node.eventIds.size,
      children
    };
  });
}
function filterLeafKeys(engine, events) {
  const keys = /* @__PURE__ */ new Set();
  const walk = (nodes) => {
    for (const node of nodes) {
      if (node.children.size) walk([...node.children.values()]);
      else for (const key of node.leaves) keys.add(key);
    }
  };
  walk(engine.tree(events));
  return [...keys];
}

// packages/core/src/ui/fields.ts
import {
  createField
} from "@octolo/js-dynamic-form";
function formOptions(appearance) {
  return {
    theme: appearance.theme ?? "default",
    size: appearance.size ?? "normal",
    colorScheme: appearance.colorScheme ?? "auto",
    radius: appearance.radius,
    borderWidth: appearance.borderWidth,
    themeColor: appearance.themeColor,
    themeTextColor: appearance.themeTextColor
  };
}
var FieldBag = class {
  #items = [];
  #cleanups = [];
  mount(host, field, appearance, focus) {
    const instance = createField(field, formOptions(appearance));
    instance.mount(host);
    if (focus && instance.control) focusKey(instance.control, focus);
    this.#items.push(instance);
    return instance;
  }
  onCleanup(cleanup) {
    this.#cleanups.push(cleanup);
  }
  destroy() {
    for (const cleanup of this.#cleanups.splice(0)) cleanup();
    for (const item of this.#items.splice(0)) item.destroy();
  }
};
function buttonField(bag, host, appearance, options) {
  const field = bag.mount(
    host,
    {
      type: "field",
      inputType: "button",
      name: options.name,
      label: options.label,
      hideLabel: true,
      value: options.value ?? options.label,
      disabled: options.disabled,
      services: options.services
    },
    appearance,
    options.name
  );
  const control = field.control;
  if (control) {
    control.setAttribute("aria-label", options.label);
    if (options.pressed !== void 0)
      control.setAttribute("aria-pressed", String(options.pressed));
    if (options.className)
      control.classList.add(...options.className.split(/\s+/));
    control.addEventListener("click", options.onClick);
  }
  return field;
}

// packages/core/src/ui/overlay-appearance.ts
function overlayAppearance(appearance) {
  const borderWidth = appearance.borderWidth && /^\d+(\.\d+)?px$/.test(appearance.borderWidth) ? parseFloat(appearance.borderWidth) : void 0;
  return {
    theme: appearance.theme,
    size: appearance.size,
    colorScheme: appearance.colorScheme,
    radius: appearance.radius,
    itemStyle: {
      background: appearance.themeColor,
      color: appearance.themeTextColor,
      ...borderWidth !== void 0 ? { borderWidth } : {}
    }
  };
}

// packages/core/src/ui/chrome.ts
import { createDatePopover } from "@octolo/js-calendar-pickers";
var PANEL_ICONS = {
  sources: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.1 14.2 5.2 8 8.3 1.8 5.2Z"/><path d="M2.2 8.05 8 10.95 13.8 8.05"/><path d="M2.2 10.7 8 13.6 13.8 10.7"/></svg>',
  filters: '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.1 3h11.8L9.15 8.35v4.15L6.85 14V8.35Z"/></svg>',
  search: '<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="4.2"/><path d="M10.2 10.2 13.6 13.6"/></svg>'
};
var VIEWS2 = [
  ["year", "Ann\xE9e"],
  ["month", "Mois"],
  ["week", "Semaine"],
  ["day", "Jour"],
  ["agenda", "Agenda"]
];
function tooltip(node, text) {
  if (node) node.dataset.jsoTooltip = text;
}
function tooltipServices(root) {
  for (const button of root.querySelectorAll("[data-field-service-action]")) {
    if (button instanceof HTMLElement)
      tooltip(button, button.getAttribute("aria-label") ?? "");
  }
}
function namedSelect(bag, host, appearance, options) {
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
        selected: item.value === options.value
      })),
      services: options.services
    },
    appearance,
    options.focus
  );
  field.control?.setAttribute("aria-label", options.label);
  tooltip(field.control, options.label);
  field.control?.addEventListener("change", () => {
    if (field.control instanceof HTMLSelectElement)
      options.onChange(field.control.value);
  });
  if (options.onAction)
    field.element.addEventListener("jdf-service-action", (event) => {
      const detail = event.detail;
      options.onAction?.(detail.action);
    });
  return field;
}
function renderToolbar(options) {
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
        title: "\xC9v\xE9nement pr\xE9c\xE9dent",
        position: "left",
        icon: { text: "\xAB" }
      },
      {
        type: "button",
        name: "prev",
        title: "Pr\xE9c\xE9dent",
        position: "left",
        icon: { text: "\u2039" }
      },
      {
        type: "button",
        name: "next",
        title: "Suivant",
        position: "right",
        icon: { text: "\u203A" }
      },
      {
        type: "button",
        name: "next-event",
        title: "\xC9v\xE9nement suivant",
        position: "right",
        icon: { text: "\xBB" }
      }
    ],
    onClick: () => void 0
  });
  if (date.control) {
    date.control.setAttribute(
      "aria-label",
      `Choisir une date, ${options.period}`
    );
    date.control.setAttribute("aria-haspopup", "dialog");
    tooltip(date.control, options.dateLabel);
    const picker = createDatePopover(date.control, {
      appearance: options.appearance,
      locale: options.locale,
      calendarSystem: options.calendarSystem,
      weekStartsOn: options.weekStartsOn,
      value: options.date,
      onChange: options.onDate
    });
    options.bag.onCleanup(() => picker.destroy());
  }
  date.element.addEventListener("jdf-service-action", (event) => {
    const action = event.detail.action;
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
    items: VIEWS2.map(([value, label]) => ({ value, label })),
    onChange: (value) => options.onView(value)
  });
  toolbar.append(viewHost);
  const controls = element("div", "jsc-toolbar-controls");
  appendPanelButtons(controls, options);
  if (options.view === "agenda" && options.onSearchOpen) {
    const searchButton = toolbarButton(
      controls,
      "search-toggle",
      "Rechercher des \xE9v\xE9nements",
      options.onSearchOpen,
      { svg: PANEL_ICONS.search }
    );
    searchButton.setAttribute("aria-expanded", "false");
  }
  if (options.canCreate)
    toolbarButton(
      controls,
      "create",
      "Ajouter un \xE9v\xE9nement",
      options.onCreate,
      {
        text: "+"
      }
    );
  toolbarButton(
    controls,
    "settings",
    "Param\xE8tres du calendrier",
    options.onSettings,
    { text: "\u2699" }
  );
  toolbar.append(controls);
  return toolbar;
}
function renderSearchToolbar(options) {
  const toolbar = element("header", "jsc-toolbar");
  toolbar.dataset.searching = "";
  toolbar.append(
    renderSearch(options.bag, options.appearance, {
      search: options.search ?? "",
      onSearch: options.onSearch,
      onSearchClose: options.onSearchClose
    })
  );
  toolbarButton(
    toolbar,
    "search-close",
    "Fermer la recherche",
    options.onSearchClose,
    { text: "\xD7" }
  );
  return toolbar;
}
function renderSearch(bag, appearance, options) {
  const host = element("div", "jsc-toolbar-search");
  const search = bag.mount(
    host,
    {
      type: "field",
      inputType: "search",
      name: "search",
      label: "Rechercher des \xE9v\xE9nements",
      hideLabel: true,
      placeholder: "Rechercher\u2026",
      value: options.search
    },
    appearance,
    "search"
  );
  search.control?.setAttribute("aria-label", "Rechercher des \xE9v\xE9nements");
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
function renderTools(options) {
  const strip = element("div", "jsc-tools");
  if (options.onSearch)
    strip.append(
      renderSearch(options.bag, options.appearance, {
        search: options.search ?? "",
        onSearch: options.onSearch
      })
    );
  appendPanelButtons(strip, options);
  return strip;
}
function appendPanelButtons(host, options) {
  if (options.onSources)
    toolbarButton(host, "sources", "Sources", options.onSources, {
      svg: PANEL_ICONS.sources
    });
  if (options.onFilters)
    toolbarButton(host, "filters", "Filtres", options.onFilters, {
      svg: PANEL_ICONS.filters
    });
}
function toolbarButton(host, name, label, onClick, icon) {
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

// packages/core/src/views/year.ts
import {
  addDays as addDays3,
  formatDay as formatDay3,
  monthRange as monthRange2,
  startOfWeek as startOfWeek2,
  today,
  weekNumber,
  yearRange as yearRange2
} from "@octolo/js-calendar-temporal";
function monthsIn(year, ctx) {
  const months = [];
  let cursor = year.start;
  while (cursor < year.end) {
    const month = monthRange2(cursor, ctx.calendarSystem, ctx.locale);
    months.push(month);
    cursor = month.end;
  }
  return months;
}
function yearView(ctx) {
  const root = element("div", "jsc-year");
  const year = yearRange2(ctx.date, ctx.calendarSystem, ctx.locale);
  const current = today(ctx.timeZone);
  const week = Array.from(
    { length: 7 },
    (_, index) => addDays3(startOfWeek2(year.start, ctx.weekStartsOn), index)
  );
  for (const month of monthsIn(year, ctx)) {
    const section = element("section", "jsc-year-month");
    const title = element(
      "button",
      "jsc-year-month-title",
      formatDay3(month.start, ctx.locale, ctx.calendarSystem, { month: "long" })
    );
    title.type = "button";
    title.dataset.day = month.start;
    title.setAttribute(
      "aria-label",
      `Voir ${formatDay3(month.start, ctx.locale, ctx.calendarSystem, {
        month: "long",
        year: "numeric"
      })}`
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
        formatDay3(day, ctx.locale, "gregory", { weekday: "narrow" })
      );
      name.dataset.jsoTooltip = formatDay3(day, ctx.locale, "gregory", {
        weekday: "long"
      });
      grid.append(name);
    }
    const lastDay = addDays3(month.end, -1);
    const firstWeek = startOfWeek2(month.start, ctx.weekStartsOn);
    const lastWeek = startOfWeek2(lastDay, ctx.weekStartsOn);
    for (let weekStart = firstWeek; weekStart <= lastWeek; weekStart = addDays3(weekStart, 7)) {
      const number = weekNumber(weekStart, ctx.weekStartsOn);
      const weekButton = element("button", "jsc-year-week");
      weekButton.append(
        element("span", "jsc-year-week-number", String(number))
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
        const day = addDays3(weekStart, index);
        if (day < month.start || day >= month.end) {
          grid.append(element("span", "jsc-year-blank"));
          continue;
        }
        const count = ctx.events.filter(
          (event) => !isInfoEvent(event) && eventOnDay(event, day, ctx.timeZone)
        ).length;
        const button = element("button", "jsc-year-day");
        button.append(
          element(
            "span",
            "jsc-year-day-number",
            formatDay3(day, ctx.locale, ctx.calendarSystem, { day: "numeric" })
          )
        );
        const badge = element(
          "span",
          "jsc-year-count",
          count ? count > 99 ? "99+" : String(count) : ""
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
          count ? `Voir le ${formatDay3(day, ctx.locale, ctx.calendarSystem)}, ${count} \xE9v\xE9nement${count > 1 ? "s" : ""}` : `Voir le ${formatDay3(day, ctx.locale, ctx.calendarSystem)}`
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

// packages/core/src/views/month.ts
import {
  daysIn as daysIn2,
  formatDay as formatDay4,
  monthRange as monthRange3,
  today as today2,
  weekNumber as weekNumber2
} from "@octolo/js-calendar-temporal";

// packages/core/src/views/event-card.ts
import { formatTime as formatTime2 } from "@octolo/js-calendar-temporal";
function eventCard(event, ctx, mode = "compact") {
  const info = isInfoEvent(event);
  const b = element(
    "button",
    `jsc-event jsc-event-${mode}${info ? " jsc-event-info" : ""}`
  );
  b.type = "button";
  b.style.setProperty(
    "--jsc-event-color",
    safeColor(event.color ?? ctx.eventColor(event))
  );
  const schedule = eventSchedule(
    event,
    ctx.locale,
    ctx.timeZone,
    ctx.calendarSystem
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
  const time = event.allDay ? "" : formatTime2(event.start, ctx.locale, ctx.timeZone);
  if (mode === "compact" && time)
    b.append(element("span", "jsc-event-time", time));
  const content = element("span", "jsc-event-content");
  content.append(element("span", "jsc-event-title", event.title));
  if (mode === "detail") {
    const subtitle = [
      event.type,
      event.location,
      typeof event.company === "string" ? event.company : void 0
    ].filter(Boolean).join(" \xB7 ");
    if (subtitle)
      content.append(element("span", "jsc-event-subtitle", subtitle));
  }
  b.append(content);
  if (!canMove && !info) b.append(element("span", "jsc-event-lock", "\u{1F512}"));
  return b;
}
function bindDrop(node, day, ctx) {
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

// packages/core/src/views/month.ts
function openFromCell(target) {
  return !(target instanceof Element && target.closest(".jsc-event, .jsc-cell-add"));
}
function monthView(ctx) {
  const grid = element("div", "jsc-month");
  const dates = daysIn2(ctx.range), month = monthRange3(ctx.date, ctx.calendarSystem, ctx.locale), current = today2(ctx.timeZone);
  const corner = element("div", "jsc-weekday jsc-week-heading", "Sem.");
  corner.dataset.jsoTooltip = "Semaine";
  grid.append(corner);
  for (const d of dates.slice(0, 7)) {
    const weekday = element(
      "div",
      "jsc-weekday",
      formatDay4(d, ctx.locale, "gregory", { weekday: "short" })
    );
    weekday.dataset.jsoTooltip = formatDay4(d, ctx.locale, "gregory", {
      weekday: "long"
    });
    grid.append(weekday);
  }
  for (let index = 0; index < dates.length; index++) {
    const day = dates[index];
    if (index % 7 === 0) {
      const week = weekNumber2(day, ctx.weekStartsOn);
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
      formatDay4(day, ctx.locale, ctx.calendarSystem)
    );
    const header = element("div", "jsc-cell-header");
    const number = element(
      "button",
      "jsc-day-number",
      formatDay4(day, ctx.locale, ctx.calendarSystem, { day: "numeric" })
    );
    number.type = "button";
    number.setAttribute(
      "aria-label",
      `Voir le ${formatDay4(day, ctx.locale, ctx.calendarSystem)}`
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
          formatDay4(day, ctx.locale, ctx.alternateCalendar, { day: "numeric" })
        )
      );
    if (ctx.canCreate) {
      const add = element("button", "jsc-cell-add", "+");
      add.type = "button";
      add.setAttribute("aria-label", `Ajouter un \xE9v\xE9nement le ${day}`);
      focusKey(add, `create:${day}`);
      add.addEventListener("click", (event) => {
        event.stopPropagation();
        ctx.onCreate(day);
      });
      header.append(add);
    }
    cell.append(header);
    const dayEvents = ctx.events.filter(
      (e) => eventOnDay(e, day, ctx.timeZone)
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

// packages/core/src/views/agenda.ts
import { formatDay as formatDay5, formatTime as formatTime3, daysIn as daysIn3 } from "@octolo/js-calendar-temporal";

// packages/core/src/views/time-layout.ts
import { instantToWall as instantToWall2 } from "@octolo/js-calendar-temporal";
var DAY_MINUTES = 24 * 60;
var OPEN_DURATION = 30;
var MIN_DURATION = 15;
function wallMinutes(instant, zone) {
  const wall = instantToWall2(instant, zone);
  return Number(wall.slice(11, 13)) * 60 + Number(wall.slice(14, 16));
}
function timedBounds(event, day, zone) {
  if (event.allDay || !eventOnDay(event, day, zone)) return null;
  const startDay = instantToWall2(event.start, zone).slice(0, 10);
  const start = startDay < day ? 0 : wallMinutes(event.start, zone);
  let end = DAY_MINUTES;
  if (event.end && event.end > event.start) {
    const endDay = instantToWall2(event.end, zone).slice(0, 10);
    if (endDay < day) return null;
    if (endDay === day) end = wallMinutes(event.end, zone);
  } else if (!event.end) {
    end = Math.min(DAY_MINUTES, start + OPEN_DURATION);
  }
  if (end <= start) end = Math.min(DAY_MINUTES, start + MIN_DURATION);
  return { start, end };
}
function layoutTimedEvents(events, day, zone) {
  const placed = events.flatMap((event) => {
    const bounds = timedBounds(event, day, zone);
    return bounds ? [{ event, ...bounds, column: 0, columns: 1 }] : [];
  }).sort(
    (a, b) => a.start - b.start || b.end - a.end || a.event.title.localeCompare(b.event.title)
  );
  let index = 0;
  while (index < placed.length) {
    let clusterEnd = placed[index].end;
    let next = index + 1;
    while (next < placed.length && placed[next].start < clusterEnd) {
      clusterEnd = Math.max(clusterEnd, placed[next].end);
      next++;
    }
    const columnEnds = [];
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

// packages/core/src/views/agenda.ts
function clusters(placed) {
  const groups = [];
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
function overlaps2(a, b) {
  return a.start < b.end && b.start < a.end;
}
function packCluster(cluster) {
  const columns = Math.max(1, cluster[0]?.columns ?? 1);
  const taken = [];
  const slots = [];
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
      ...slots.filter((other) => overlaps2(slot.item, other.item)).map((other) => other.row)
    );
    slot.rowSpan = last - slot.row + 1;
  }
  return { columns, slots };
}
function agendaTime(event, ctx) {
  const first = eventDay(event, ctx.timeZone);
  const last = eventLastDay(event, ctx.timeZone);
  const spansDays = last > first;
  const time = element(
    "div",
    "jsc-agenda-time",
    event.allDay ? spansDays ? formatDay5(first, ctx.locale, ctx.calendarSystem, {
      day: "numeric",
      month: "short"
    }) : "Journ\xE9e" : formatTime3(event.start, ctx.locale, ctx.timeZone)
  );
  if (event.allDay && spansDays)
    time.append(
      element(
        "small",
        "",
        formatDay5(last, ctx.locale, ctx.calendarSystem, {
          day: "numeric",
          month: "short"
        })
      )
    );
  else if (event.end && !event.allDay)
    time.append(
      element("small", "", formatTime3(event.end, ctx.locale, ctx.timeZone))
    );
  return time;
}
function agendaRow(event, ctx) {
  const row = element("div", "jsc-agenda-row");
  row.append(agendaTime(event, ctx), eventCard(event, ctx, "detail"));
  return row;
}
function agendaView(ctx) {
  const root = element("div", "jsc-agenda");
  let count = 0;
  for (const day of daysIn3(ctx.range)) {
    const events = ctx.events.filter((event) => eventOnDay(event, day, ctx.timeZone)).sort(sortEvents);
    if (!events.length) continue;
    const section = element("section", "jsc-agenda-day");
    const header = element(
      "h3",
      "jsc-agenda-heading",
      formatDay5(day, ctx.locale, ctx.calendarSystem)
    );
    header.append(element("span", "jsc-muted", `${events.length}`));
    section.append(header);
    for (const event of events.filter(
      (item) => item.allDay && !isInfoEvent(item)
    )) {
      count++;
      section.append(agendaRow(event, ctx));
    }
    const placed = layoutTimedEvents(
      events.filter((item) => !item.allDay && !isInfoEvent(item)),
      day,
      ctx.timeZone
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
          eventCard(slot.item.event, ctx, "detail")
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
        "Aucun \xE9v\xE9nement pour cette p\xE9riode et ces filtres."
      )
    );
  if (ctx.maxAgendaDays < 365)
    buttonField(ctx.fields, root, ctx.appearance, {
      name: "agenda-more",
      label: "Afficher 30 jours de plus",
      className: "jsc-more",
      onClick: ctx.onMore
    });
  return root;
}

// packages/core/src/views/time-grid.ts
import { daysIn as daysIn4, formatDay as formatDay6, formatTime as formatTime4 } from "@octolo/js-calendar-temporal";
var DAY_MINUTES2 = 24 * 60;
function timeGridView(ctx) {
  const days = daysIn4(ctx.range);
  const table = element("div", "jsc-time-grid");
  table.style.setProperty("--jsc-day-count", String(days.length));
  table.dataset.days = String(days.length);
  table.append(element("div", "jsc-time-label", ""));
  for (const day of days) {
    const head = element("div", "jsc-time-head");
    const label = formatDay6(day, ctx.locale, ctx.calendarSystem, {
      weekday: "short",
      day: "numeric",
      month: "short"
    });
    if (days.length > 1) {
      const dayButton = element("button", "jsc-time-day-button", label);
      dayButton.type = "button";
      dayButton.dataset.day = day;
      dayButton.setAttribute(
        "aria-label",
        `Voir le ${formatDay6(day, ctx.locale, ctx.calendarSystem)}`
      );
      dayButton.dataset.jsoTooltip = formatDay6(
        day,
        ctx.locale,
        ctx.calendarSystem
      );
      focusKey(dayButton, `day:${day}`);
      dayButton.addEventListener("click", () => ctx.onOpenDay(day));
      head.append(dayButton);
    } else {
      head.textContent = label;
      head.dataset.jsoTooltip = formatDay6(day, ctx.locale, ctx.calendarSystem);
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
  table.append(element("div", "jsc-time-label", "Journ\xE9e"));
  for (const day of days) {
    const cell = element("div", "jsc-time-cell");
    const allDay = ctx.events.filter(
      (item) => item.allDay && eventOnDay(item, day, ctx.timeZone)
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
      element("div", "jsc-time-label", `${String(hour).padStart(2, "0")}:00`)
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
      card.style.top = `${item.start / DAY_MINUTES2 * 100}%`;
      card.style.height = `${(item.end - item.start) / DAY_MINUTES2 * 100}%`;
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
            `${formatTime4(item.event.start, ctx.locale, ctx.timeZone)} \u2013 ${formatTime4(item.event.end, ctx.locale, ctx.timeZone)}`
          )
        );
      column.append(card);
    }
    bindDrop(column, day, ctx);
    table.append(column);
  }
  return table;
}

// packages/core/src/integrations/overlay.ts
import {
  createBlock,
  createContentRow,
  createDialog
} from "@octolo/js-overlay";
var OctoloOverlayAdapter = class {
  #closers = /* @__PURE__ */ new Set();
  open(content, appearance) {
    const body = createBlock([], {
      grow: true,
      scroll: true,
      padding: "0.75rem 1rem 1rem"
    });
    body.classList.add("jsc-modal-body");
    let dialog, layout, cleanup, closed = false;
    const close = () => {
      if (closed) return;
      closed = true;
      this.#closers.delete(close);
      dialog?.destroy();
      if (typeof cleanup === "function") cleanup();
      layout?.destroy();
    };
    const heading = createContentRow({
      label: content.title,
      border: "bottom",
      padding: "0.3rem 0.2rem 0.3rem 1rem",
      inlineActions: [
        {
          name: "close-dialog",
          label: "Fermer",
          icon: "\xD7",
          action: close
        }
      ]
    });
    heading.classList.add("jsc-modal-header");
    layout = createBlock([heading, body], { grow: true });
    layout.classList.add("jsc-modal");
    paintAppearance(layout, appearance);
    try {
      dialog = createDialog(layout, {
        label: content.title,
        ...overlayAppearance(appearance),
        onOpenChange: (open) => {
          if (!open) queueMicrotask(close);
        }
      });
      paintAppearance(dialog.element, appearance);
      this.#closers.add(close);
      cleanup = content.render(body, close);
      if (!closed) dialog.open();
      return close;
    } catch (error) {
      close();
      throw error;
    }
  }
  destroy() {
    for (const close of [...this.#closers]) close();
  }
};

// packages/core/src/integrations/event-editor.ts
import { renderForm, readForm, destroyForm } from "@octolo/js-dynamic-form";
import { createAlertDialog } from "@octolo/js-overlay";
import { mountDateField } from "@octolo/js-calendar-pickers";
import {
  addDays as addDays4,
  instantToWall as instantToWall3,
  wallToInstant,
  formatDay as formatDay7,
  formatTime as formatTime5
} from "@octolo/js-calendar-temporal";
function enhanceDates(form, appearance, locale, calendarSystem) {
  const cleanups = [];
  for (const input of form.querySelectorAll("input[type=date]")) {
    if (!(input instanceof HTMLInputElement)) continue;
    const host = input.closest("[data-field]") ?? input.parentElement;
    if (!host) continue;
    cleanups.push(
      mountDateField(input, { appearance, locale, calendarSystem }, host)
    );
  }
  return () => {
    for (const cleanup of cleanups) cleanup();
  };
}
function eventEditor(o) {
  const e = o.event;
  return {
    title: e ? e.title : "Nouvel \xE9v\xE9nement",
    render(container, close) {
      const editable = !e || o.can("edit"), movable = !e || o.can("move"), resizable = !e || o.can("resize");
      const saveAllowed = editable || movable || resizable;
      if (e && !saveAllowed) {
        const details = element("div", "jsc-details");
        details.append(
          element(
            "p",
            "",
            `${formatDay7(e.allDay ? e.start : instantToWall3(e.start, o.zone).slice(0, 10), o.locale, o.calendarSystem)}${e.allDay ? " \xB7 Journ\xE9e" : ` \xB7 ${formatTime5(e.start, o.locale, o.zone)}`}`
          )
        );
        if (e.location) details.append(element("p", "", e.location));
        if (e.description) details.append(element("p", "", e.description));
        details.append(
          element("p", "jsc-muted", "\xC9v\xE9nement en lecture seule.")
        );
        container.append(details);
        return;
      }
      const allDay = e?.allDay ?? false;
      const initialStart = e ? allDay ? e.start : instantToWall3(e.start, o.zone) : `${o.day}T09:00`;
      const initialEnd = e ? e.end ? allDay ? e.end : instantToWall3(e.end, o.zone) : "" : `${o.day}T10:00`;
      const sources = !e ? o.sources ?? [] : [];
      const fields = [
        ...sources.length ? [
          {
            type: "field",
            inputType: "select",
            name: "sourceId",
            label: "Calendrier",
            value: sources[0].id,
            required: true,
            options: sources.map((source, index) => ({
              value: source.id,
              label: source.label,
              selected: index === 0
            }))
          }
        ] : [],
        {
          type: "field",
          inputType: "text",
          name: "title",
          label: "Titre",
          value: e?.title ?? "",
          required: true,
          readonly: !editable
        },
        {
          type: "field",
          inputType: "checkbox",
          name: "allDay",
          label: "Journ\xE9e",
          checkboxLabel: "Journ\xE9e enti\xE8re",
          checked: allDay,
          disabled: !movable
        },
        {
          type: "field",
          inputType: allDay ? "date" : "datetime-local",
          name: "start",
          label: "D\xE9but",
          value: initialStart,
          required: true,
          readonly: !movable
        },
        {
          type: "field",
          inputType: allDay ? "date" : "datetime-local",
          name: "end",
          label: allDay ? "Fin (exclusive)" : "Fin",
          value: initialEnd,
          readonly: !resizable
        },
        {
          type: "field",
          inputType: "text",
          name: "location",
          label: "Lieu",
          value: e?.location ?? "",
          readonly: !editable
        },
        {
          type: "field",
          inputType: "textarea",
          name: "description",
          label: "Description",
          value: e?.description ?? "",
          readonly: !editable
        }
      ];
      const config = {
        name: "event",
        fields: [
          ...fields,
          {
            type: "row",
            class: "jsc-modal-actions",
            fields: [
              ...e && o.onDelete && o.can("delete") ? [
                {
                  type: "field",
                  inputType: "button",
                  name: "delete",
                  label: "Supprimer",
                  hideLabel: true,
                  value: "Supprimer",
                  class: "jsc-danger"
                }
              ] : [],
              {
                type: "field",
                inputType: "button",
                name: "cancel",
                label: "Annuler",
                hideLabel: true,
                value: "Annuler"
              },
              {
                type: "field",
                inputType: "submit",
                name: "save",
                label: "Enregistrer",
                hideLabel: true,
                value: "Enregistrer"
              }
            ]
          }
        ]
      };
      const form = renderForm(container, config, formOptions(o.appearance));
      const dates = enhanceDates(
        form,
        o.appearance,
        o.locale,
        o.calendarSystem
      );
      const status = element("p", "jsc-form-status");
      status.setAttribute("role", "alert");
      container.append(status);
      form.querySelector("[name=cancel]")?.addEventListener("click", close);
      let alert;
      form.querySelector("[name=delete]")?.addEventListener("click", (event) => {
        const trigger = event.currentTarget;
        if (!(trigger instanceof HTMLElement)) return;
        alert?.destroy();
        alert = createAlertDialog(trigger, {
          title: "Supprimer l\u2019\xE9v\xE9nement",
          description: "Cette action retire l\u2019\xE9v\xE9nement de la source locale.",
          cancelLabel: "Annuler",
          confirmLabel: "Supprimer",
          ...overlayAppearance(o.appearance),
          onConfirm: () => {
            void o.onDelete().then(close).catch((err) => {
              status.textContent = err instanceof Error ? err.message : String(err);
            });
          }
        });
        alert.open();
      });
      form.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        const save = form.querySelector("[name=save]");
        if (save) save.disabled = true;
        status.textContent = "";
        try {
          const v = readForm(form);
          const nextAllDay = v.allDay === true;
          const start = String(v.start ?? initialStart), end = String(v.end ?? initialEnd);
          const event = {
            ...e,
            id: e?.id ?? globalThis.crypto?.randomUUID?.() ?? `event-${Date.now()}-${Math.random().toString(36).slice(2)}`,
            title: String(v.title ?? e?.title ?? ""),
            start: nextAllDay ? start.slice(0, 10) : wallToInstant(
              start.length === 10 ? `${start}T09:00` : start,
              o.zone
            ),
            end: end ? nextAllDay ? end.slice(0, 10) : wallToInstant(
              end.length === 10 ? `${end}T10:00` : end,
              o.zone
            ) : nextAllDay ? addDays4(start.slice(0, 10), 1) : void 0,
            allDay: nextAllDay,
            location: String(v.location ?? e?.location ?? ""),
            description: String(v.description ?? e?.description ?? ""),
            ...sources.length ? { sourceId: String(v.sourceId ?? sources[0].id) } : {}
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
    }
  };
}

// packages/core/src/calendar.ts
var VIEWS3 = ["year", "month", "week", "day", "agenda"];
function isEventSource(source) {
  return "provider" in source;
}
function providerSearchParam(provider) {
  const value = provider.options?.searchParam;
  return typeof value === "string" && value ? value : void 0;
}
var SYSTEMS = [
  ["gregory", "Gr\xE9gorien"],
  ["islamic-umalqura", "H\xE9girien (Umm al-Qura)"],
  ["islamic-civil", "H\xE9girien civil"],
  ["chinese", "Chinois"],
  ["hebrew", "H\xE9bra\xEFque"],
  ["persian", "Persan"],
  ["buddhist", "Bouddhiste"],
  ["japanese", "Japonais"],
  ["indian", "Indien"],
  ["ethiopic", "\xC9thiopien"],
  ["coptic", "Copte"],
  ["roc", "Ta\xEFwanais"]
];
var Calendar = class {
  root;
  sources;
  filters;
  ready;
  #bus = new EventBus();
  #date;
  #view;
  #system;
  #zone;
  #locale;
  #appearance;
  #agendaDays;
  #initialAgendaDays;
  #weekStartsOn;
  #search = "";
  #searchOpen = false;
  #searchProvider;
  #searchResults;
  #searchAbort;
  #searchTimer;
  #searchSeq = 0;
  #panel;
  #panelClose;
  #destroyed = false;
  #timer;
  #local;
  #config;
  #overlay;
  #status = "";
  #jump = 0;
  #mutationControllers = /* @__PURE__ */ new Set();
  #mutations = /* @__PURE__ */ new Set();
  #fields = new FieldBag();
  #tooltips;
  constructor(target, config = {}) {
    if (!(target instanceof HTMLElement))
      throw new TypeError("Expected container HTMLElement");
    this.#config = {
      ...config,
      calendarSystem: normalizeCalendarSystem(
        config.calendarSystem ?? "gregory"
      ),
      alternateCalendar: config.alternateCalendar ? normalizeCalendarSystem(config.alternateCalendar) : void 0
    };
    this.#zone = config.timeZone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
    this.#locale = config.locale ?? "fr-FR";
    this.#system = normalizeCalendarSystem(config.calendarSystem ?? "gregory");
    this.#date = config.date ?? today3(this.#zone);
    this.#view = config.view ?? "month";
    this.#weekStartsOn = config.weekStartsOn ?? 1;
    this.#initialAgendaDays = this.#agendaDays = config.agendaDays ?? 30;
    this.#appearance = { ...config.appearance };
    assertDay3(this.#date);
    if (!VIEWS3.includes(this.#view)) throw new TypeError("Unsupported view");
    if (!calendarSupported2(this.#system) || config.alternateCalendar && !calendarSupported2(normalizeCalendarSystem(config.alternateCalendar)))
      throw new RangeError("Unsupported calendar system");
    if (!timeZoneSupported(this.#zone))
      throw new RangeError("Unsupported time zone");
    new Intl.DateTimeFormat(this.#locale);
    assertWeekStartsOn(this.#weekStartsOn);
    if (!Number.isInteger(this.#agendaDays) || this.#agendaDays < 1 || this.#agendaDays > 365)
      throw new RangeError("Invalid week or agenda settings");
    this.#searchProvider = this.#createSearchProvider(config.search);
    const sources = [...config.sources ?? []].map(
      (source) => isEventSource(source) ? source : createRestSource(source)
    );
    if (config.events || !sources.length) {
      if (sources.some((s) => s.id === "local"))
        throw new Error("Source id local is reserved for config.events");
      this.#local = new MemoryEventProvider(config.events ?? []);
      sources.unshift({
        id: "local",
        label: "\xC9v\xE9nements locaux",
        provider: this.#local,
        editable: true,
        creatable: true,
        color: "#3976d5"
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
    if (config.autoRefreshMs && Number.isFinite(config.autoRefreshMs) && config.autoRefreshMs >= 1e3)
      this.#timer = setInterval(
        () => void this.refresh(),
        config.autoRefreshMs
      );
  }
  getPage(query = {}) {
    return calendarPage({
      date: query.date ?? this.#date,
      view: query.view ?? query.format ?? this.#view,
      format: query.format ?? query.view ?? this.#view,
      calendarSystem: query.calendarSystem ?? this.#system,
      weekStartsOn: query.weekStartsOn ?? this.#weekStartsOn,
      agendaDays: query.agendaDays ?? this.#agendaDays,
      locale: query.locale ?? this.#locale
    });
  }
  #createSearchProvider(search) {
    if (!search) return void 0;
    if (search.url !== void 0 && !search.url)
      throw new TypeError("Invalid search url");
    if (search.param !== void 0 && !search.param)
      throw new TypeError("Invalid search param");
    if (search.debounceMs !== void 0 && (!Number.isFinite(search.debounceMs) || search.debounceMs < 0))
      throw new RangeError("Invalid search debounce");
    if (!search.url) return void 0;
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
      pagination: search.itemsPath ? { type: "none", itemsPath: search.itemsPath } : void 0
    });
  }
  #providerOptions(provider) {
    return provider.options;
  }
  #usesRemoteSearch(sourceId) {
    const provider = this.sources.states.get(sourceId)?.source.provider;
    if (!provider) return false;
    if (providerSearchParam(provider)) return true;
    return Boolean(
      this.#config.search?.param && typeof this.#providerOptions(provider)?.endpoint === "string"
    );
  }
  #hasRemoteSourceSearch() {
    return [...this.sources.states.values()].some(
      (state) => this.#usesRemoteSearch(state.source.id)
    );
  }
  #clearDedicatedSearch() {
    if (this.#searchTimer) {
      clearTimeout(this.#searchTimer);
      this.#searchTimer = void 0;
    }
    this.#searchSeq++;
    this.#searchAbort?.abort();
    this.#searchAbort = void 0;
    this.#searchResults = void 0;
  }
  #scheduleRemoteSearch(task) {
    const wait = this.#search ? this.#config.search?.debounceMs ?? 250 : 0;
    if (wait <= 0) {
      void this.#run(task());
      return;
    }
    this.#searchTimer = setTimeout(() => {
      this.#searchTimer = void 0;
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
    const controller = this.#searchAbort = new AbortController();
    const seq = ++this.#searchSeq;
    try {
      const events = await this.#readSearch(this.#query(), controller.signal);
      if (this.#destroyed || seq !== this.#searchSeq) return;
      this.#searchResults = events;
      this.#status = "";
      this.#changed("filter:change");
    } catch (error) {
      if (controller.signal.aborted || this.#destroyed || seq !== this.#searchSeq)
        return;
      this.#searchResults = [];
      this.#status = error instanceof Error ? error.message : String(error);
      this.#changed("filter:change");
    }
  }
  async #readSearch(query, signal) {
    if (!this.#searchProvider) return [];
    const input = await this.#searchProvider.list({ ...query, signal });
    if (!Array.isArray(input))
      throw new TypeError("Provider must return an array");
    const dedup = /* @__PURE__ */ new Map();
    for (const raw of input) {
      const event = normalizeEvent(cloneEventData(raw), "search");
      dedup.set(eventKey(event), event);
    }
    return [...dedup.values()].filter(
      (event) => overlaps(event, query, query.timeZone, {
        start: query.instantStart,
        end: query.instantEnd
      })
    ).sort(sortEvents);
  }
  #range() {
    return this.getPage().range;
  }
  #query(range = this.#range()) {
    const instants = rangeInstants2(range, this.#zone);
    const search = this.#view === "agenda" && this.#search ? this.#search : void 0;
    const searchParam = search ? this.#config.search?.param ?? void 0 : void 0;
    return {
      ...range,
      timeZone: this.#zone,
      instantStart: instants.start,
      instantEnd: instants.end,
      search,
      searchParam
    };
  }
  #matchesVisible(event) {
    if (!this.filters.matches(event)) return false;
    if (this.#view !== "agenda" || !this.#search) return true;
    if (this.#usesRemoteSearch(event.sourceId)) return true;
    return [
      event.title,
      event.description,
      event.location,
      event.type,
      event.company
    ].filter(Boolean).join(" ").toLocaleLowerCase(this.#locale).includes(this.#search.toLocaleLowerCase(this.#locale));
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
      groupBy: this.filters.order
    };
  }
  getEvents() {
    return this.sources.all(this.#query()).map((e) => cloneEventData(e));
  }
  getVisibleEvents() {
    if (this.#searchProvider && this.#view === "agenda" && this.#search)
      return (this.#searchResults ?? []).filter((event) => this.filters.matches(event)).map((event) => cloneEventData(event));
    return this.getEvents().filter((event) => this.#matchesVisible(event));
  }
  on(name, listener) {
    return this.#bus.on(name, listener);
  }
  #assertLive() {
    if (this.#destroyed) throw new Error("Calendar destroyed");
  }
  #changed(name) {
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
  async setDate(date) {
    this.#assertLive();
    assertDay3(date);
    this.#jump++;
    this.#date = date;
    this.#agendaDays = this.#initialAgendaDays;
    this.#changed("date:change");
    await this.#load();
  }
  async setView(view) {
    this.#assertLive();
    if (!VIEWS3.includes(view)) throw new TypeError("Unsupported view");
    this.#view = view;
    if (view !== "agenda") {
      this.#searchOpen = false;
      this.#clearDedicatedSearch();
    }
    this.#agendaDays = this.#initialAgendaDays;
    this.#changed("view:change");
    await this.#load();
  }
  async #show(view, date) {
    this.#assertLive();
    assertDay3(date);
    if (!VIEWS3.includes(view)) throw new TypeError("Unsupported view");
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
  async setCalendarSystem(system) {
    this.#assertLive();
    const next = normalizeCalendarSystem(system);
    if (!calendarSupported2(next))
      throw new RangeError("Unsupported calendar system");
    this.#system = next;
    this.#changed("calendar:change");
    await this.#load();
  }
  async setWeekStartsOn(weekStartsOn) {
    this.#assertLive();
    assertWeekStartsOn(weekStartsOn);
    this.#weekStartsOn = weekStartsOn;
    this.#changed("week:change");
    await this.#load();
  }
  async setAgendaDays(agendaDays) {
    this.#assertLive();
    if (!Number.isInteger(agendaDays) || agendaDays < 1 || agendaDays > 365)
      throw new RangeError("Invalid agenda length");
    this.#initialAgendaDays = this.#agendaDays = agendaDays;
    this.#changed("range:change");
    await this.#load();
  }
  setAlternateCalendar(system) {
    this.#assertLive();
    if (system && !calendarSupported2(normalizeCalendarSystem(system)))
      throw new RangeError("Unsupported calendar system");
    this.#config.alternateCalendar = system ? normalizeCalendarSystem(system) : void 0;
    this.#changed("calendar:change");
  }
  setSearch(search) {
    this.#assertLive();
    this.#search = search;
    if (this.#searchTimer) {
      clearTimeout(this.#searchTimer);
      this.#searchTimer = void 0;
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
  async navigate(delta) {
    this.#assertLive();
    if (!Number.isInteger(delta)) throw new TypeError("Expected integer delta");
    await this.setDate(this.#shift(delta));
  }
  async goToVisibleEvent(delta) {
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
      const range = delta > 0 ? { start: cursor, end: addDays5(cursor, horizon) } : { start: addDays5(cursor, -horizon), end: cursor };
      let events;
      try {
        events = this.#searchProvider && this.#search ? (await this.#readSearch(
          this.#query(range),
          new AbortController().signal
        )).filter((event2) => this.filters.matches(event2)) : (await this.sources.peek(this.#query(range))).filter(
          (event2) => this.#matchesVisible(event2)
        );
      } catch (error) {
        if (this.#destroyed || token !== this.#jump) return;
        throw error;
      }
      if (this.#destroyed || token !== this.#jump) return;
      const event = adjacentVisibleEvent(events, page, this.#zone, delta);
      if (event) {
        await this.setDate(
          delta > 0 ? eventDay(event, this.#zone) : eventLastDay(event, this.#zone)
        );
        return;
      }
      cursor = delta > 0 ? range.end : range.start;
      scanned += horizon;
    }
  }
  async goToday() {
    this.#assertLive();
    await this.setDate(today3(this.#zone));
  }
  async setTimeZone(zone) {
    this.#assertLive();
    if (!timeZoneSupported(zone)) throw new RangeError("Unsupported time zone");
    this.#zone = zone;
    this.#changed("timezone:change");
    await this.#load();
  }
  setLocale(locale) {
    this.#assertLive();
    new Intl.DateTimeFormat(locale);
    this.#locale = locale;
    this.#changed("locale:change");
  }
  setAppearance(appearance) {
    this.#assertLive();
    const next = { ...this.#appearance, ...appearance };
    paintAppearance(this.root, next);
    this.#appearance = next;
    this.#changed("appearance:change");
  }
  setGroupBy(order) {
    this.#assertLive();
    this.filters.setOrder(order);
    this.#changed("filter:change");
  }
  setFilterLeaves(keys, enabled) {
    this.#assertLive();
    this.filters.setLeaves(keys, enabled);
    this.#changed("filter:change");
  }
  clearFilters() {
    this.#assertLive();
    this.filters.clear();
    this.#changed("filter:change");
  }
  async setSourceEnabled(id, enabled) {
    this.#assertLive();
    const state = this.sources.states.get(id);
    if (!state) throw new Error("Unknown source");
    state.enabled = enabled;
    this.#changed("source:toggle");
    await this.#load();
  }
  async setEvents(events) {
    this.#assertLive();
    if (!this.#local) throw new Error("No config.events memory source");
    this.#local.replace(events);
    this.sources.invalidate("local");
    await this.#load();
  }
  #lookup(sourceId, id) {
    const s = this.sources.states.get(sourceId), event = s?.events.find((e) => e.id === id);
    if (!s || !event || !s.enabled || !canEvent(s.source, event, "view"))
      throw new Error("Unknown or inaccessible event in loaded range");
    return { s, event };
  }
  #can(e, action) {
    const s = this.sources.states.get(e.sourceId);
    return !!s && canEvent(s.source, e, action);
  }
  #writable() {
    return [...this.sources.states.values()].filter((s) => s.enabled && canCreateSource(s.source)).map((s) => s.source);
  }
  async #mutate(key, fn) {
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
  async addEvent(sourceId, input) {
    const s = this.sources.states.get(sourceId);
    if (!s?.enabled || !canCreateSource(s.source))
      throw new Error("Source read-only");
    normalizeEvent(input, sourceId);
    return this.#mutate(
      JSON.stringify([sourceId, input.id]),
      async (signal) => {
        const raw = await s.source.provider.create(input, signal);
        signal.throwIfAborted();
        const e = normalizeEvent(raw, sourceId);
        this.sources.invalidate(sourceId);
        await this.#load();
        this.#bus.emit("event:created", e);
        return e;
      }
    );
  }
  async updateEvent(sourceId, id, patch, action = "edit") {
    const { s, event } = this.#lookup(sourceId, id);
    if (!s.source.provider.update) throw new Error("Source read-only");
    const clean = { ...patch };
    for (const key of ["id", "sourceId", "permissions"]) delete clean[key];
    const merged = normalizeEvent({ ...event, ...clean }, sourceId);
    const actions = /* @__PURE__ */ new Set();
    const changedStart = merged.start !== event.start, changedEnd = merged.end !== event.end;
    if (changedStart) actions.add("move");
    if (changedEnd) {
      const shift = event.allDay && merged.allDay ? daysBetween(event.start, merged.start) : Date.parse(merged.start) - Date.parse(event.start);
      const endShift = event.end && merged.end ? event.allDay && merged.allDay ? daysBetween(event.end, merged.end) : Date.parse(merged.end) - Date.parse(event.end) : NaN;
      if (!changedStart || shift !== endShift) actions.add("resize");
    }
    if (Object.keys(clean).some(
      (k) => !["start", "end"].includes(k) && event[k] !== clean[k]
    ))
      actions.add("edit");
    if (!actions.size) return { ...event };
    if (action !== "edit") actions.add(action);
    for (const a of actions)
      if (!canEvent(s.source, event, a))
        throw new Error(`Action non autoris\xE9e : ${a}`);
    return this.#mutate(eventKey(event), async (signal) => {
      for (const a of actions) {
        if (await this.#config.hooks?.beforeMutation?.({
          event: cloneEventData(event),
          patch: clean,
          action: a,
          calendar: this
        }) === false)
          throw new Error("Modification refus\xE9e par le service h\xF4te");
      }
      signal.throwIfAborted();
      const raw = await s.source.provider.update(id, clean, signal);
      signal.throwIfAborted();
      const result = normalizeEvent(raw, sourceId);
      if (result.id !== id) throw new Error("Provider changed the event id");
      this.sources.invalidate(sourceId);
      await this.#load();
      this.#bus.emit("event:updated", result);
      return result;
    });
  }
  async removeEvent(sourceId, id) {
    const { s, event } = this.#lookup(sourceId, id);
    if (!canEvent(s.source, event, "delete") || !s.source.provider.remove)
      throw new Error("Suppression non autoris\xE9e");
    return this.#mutate(eventKey(event), async (signal) => {
      if (await this.#config.hooks?.beforeMutation?.({
        event: cloneEventData(event),
        action: "delete",
        calendar: this
      }) === false)
        throw new Error("Suppression refus\xE9e par le service h\xF4te");
      signal.throwIfAborted();
      await s.source.provider.remove(id, signal);
      signal.throwIfAborted();
      this.sources.invalidate(sourceId);
      await this.#load();
      this.#bus.emit("event:deleted", event);
    });
  }
  open(content) {
    this.#assertLive();
    return this.#overlay.open(content, this.#appearance);
  }
  #closePanel() {
    this.#panelClose?.();
  }
  #destroyPanel() {
    if (this.#panel?.form) destroyForm2(this.#panel.form);
    this.#panel = void 0;
    this.#panelClose = void 0;
  }
  #openPanel(kind) {
    this.#closePanel();
    this.#panelClose = this.open({
      title: kind === "sources" ? "Sources" : "Filtres",
      render: (body) => {
        this.#panel = { kind, body };
        this.#paintPanel();
        return () => this.#destroyPanel();
      }
    });
  }
  #paintPanel() {
    const panel = this.#panel;
    if (!panel) return;
    const scroll = panel.body.scrollTop;
    if (panel.form) destroyForm2(panel.form);
    panel.body.replaceChildren();
    const config = panel.kind === "sources" ? sourceForm(this.sources, this.#locale) : filterForm(this.filters, this.getEvents());
    const form = renderForm2(panel.body, config, formOptions(this.#appearance));
    panel.form = form;
    form.addEventListener("submit", (event) => event.preventDefault());
    form.addEventListener("change", (event) => {
      const target = event.target;
      if (!(target instanceof HTMLSelectElement)) return;
      const values = readForm2(form);
      if (panel.kind === "sources" && target.name === "sources") {
        const enabled = new Set(
          Array.isArray(values.sources) ? values.sources.map(String) : []
        );
        for (const state of this.sources.states.values()) {
          const next = enabled.has(state.source.id);
          if (state.enabled !== next)
            this.#run(this.setSourceEnabled(state.source.id, next));
        }
        return;
      }
      if (target.name === "groupBy") {
        const order = Array.isArray(values.groupBy) ? values.groupBy.map(String) : [];
        this.setGroupBy(order);
        return;
      }
      if (target.name !== "filters") return;
      const selected = new Set(
        Array.isArray(values.filters) ? values.filters.map(String) : []
      );
      const leaves = filterLeafKeys(this.filters, this.getEvents());
      this.filters.clear();
      this.filters.setLeaves(
        leaves.filter((key) => !selected.has(key)),
        false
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
  #openSettings(systems) {
    this.open({
      title: "Param\xE8tres du calendrier",
      render: (body) => {
        const bag = new FieldBag();
        const system = bag.mount(
          body,
          {
            type: "field",
            inputType: "select",
            name: "calendar-system",
            label: "Syst\xE8me calendaire",
            value: this.#system,
            options: systems.map((item) => ({
              ...item,
              selected: item.value === this.#system
            }))
          },
          this.#appearance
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
            label: "Zone g\xE9ographique",
            value: this.#zone,
            locale: this.#locale
          },
          this.#appearance
        );
        zone.element.addEventListener("change", () => {
          if (zone.control instanceof HTMLInputElement && zone.control.value)
            this.#run(this.setTimeZone(zone.control.value));
        });
        return () => bag.destroy();
      }
    });
  }
  async #eventClick(event, originalEvent) {
    this.#bus.emit("event:click", {
      event: cloneEventData(event),
      originalEvent
    });
    const handled = await this.#config.hooks?.onEventClick?.({
      event: cloneEventData(event),
      originalEvent,
      calendar: this,
      can: (a) => this.#can(event, a),
      open: (c) => this.open(c),
      refresh: () => this.refresh()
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
          const patch = {};
          for (const key of [
            "title",
            "location",
            "description",
            "start",
            "end"
          ]) {
            if ((key === "title" || key === "location" || key === "description") && !this.#can(event, "edit"))
              continue;
            const val = input[key];
            if ((val ?? "") !== (event[key] ?? "")) patch[key] = val;
          }
          return this.updateEvent(event.sourceId, event.id, patch);
        },
        onDelete: () => this.removeEvent(event.sourceId, event.id)
      })
    );
  }
  #create(day) {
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
          label: source.label
        })),
        can: () => true,
        onSave: (input) => {
          const sourceId = input.sourceId ?? sources[0].id;
          if (!sources.some((source) => source.id === sourceId))
            throw new Error("Source read-only");
          return this.addEvent(sourceId, input);
        }
      })
    );
  }
  async #move(key, day) {
    const e = this.getEvents().find((event) => eventKey(event) === key);
    if (!e || !this.#can(e, "move")) return;
    const delta = daysBetween(eventDay(e, this.#zone), day);
    if (!delta) return;
    let start, end;
    if (e.allDay) {
      start = addDays5(e.start, delta);
      end = e.end ? addDays5(e.end, delta) : void 0;
    } else {
      const wall = instantToWall4(e.start, this.#zone);
      start = wallToInstant2(`${day}${wall.slice(10)}`, this.#zone);
      end = e.end ? new Date(
        Date.parse(start) + (Date.parse(e.end) - Date.parse(e.start))
      ).toISOString() : void 0;
    }
    await this.updateEvent(e.sourceId, e.id, { start, end }, "move");
  }
  #run(promise) {
    void promise.catch((error) => {
      if (this.#destroyed) return;
      this.#status = error instanceof Error ? error.message : String(error);
      this.#render();
      this.#bus.emit("error", error);
    });
  }
  #shift(delta) {
    return this.#view === "year" ? shiftYear(this.#date, delta, this.#system) : this.#view === "month" ? shiftMonth(this.#date, delta, this.#system) : addDays5(
      this.#date,
      delta * (this.#view === "week" ? 7 : this.#view === "agenda" ? this.#agendaDays : 1)
    );
  }
  #navigate(delta) {
    this.#run(this.setDate(this.#shift(delta)));
  }
  #syncControl(states) {
    const loading = states.filter((s) => s.status === "loading").length, errors = states.filter((s) => s.status === "error").length, synced = states.filter((s) => s.enabled && s.lastLoaded).map((s) => s.lastLoaded);
    const text = this.#status || (loading ? "Synchronisation\u2026" : errors ? `${errors} source(s) en erreur` : synced.length ? `Derni\xE8re synchro : ${formatSyncTime(Math.max(...synced), this.#locale)}` : "Jamais synchronis\xE9");
    const tone = errors || this.#status ? "jsc-source-error" : "jsc-muted";
    if (this.#config.showTools === false) return element("span", tone, text);
    const host = element("div", tone);
    const field = buttonField(this.#fields, host, this.#appearance, {
      name: "refresh",
      label: "Relancer la synchronisation",
      value: text,
      className: "jsc-footer-sync",
      disabled: loading > 0,
      onClick: () => this.#run(this.refresh())
    });
    if (field.control)
      field.control.dataset.jsoTooltip = "Relancer la synchronisation";
    return host;
  }
  #render() {
    if (this.#destroyed) return;
    const focused = document.activeElement instanceof HTMLElement && this.root.contains(document.activeElement) ? document.activeElement.dataset.jscFocus : void 0;
    const oldScroll = this.root.querySelector(".jsc-view-scroll");
    const top = oldScroll?.scrollTop ?? 0, left = oldScroll?.scrollLeft ?? 0;
    this.#tooltips?.destroy();
    this.#tooltips = void 0;
    this.#fields.destroy();
    this.#fields = new FieldBag();
    const range = this.#range(), all = this.getEvents(), visible = this.getVisibleEvents();
    this.root.dir = this.#config.direction && this.#config.direction !== "auto" ? this.#config.direction : /^(ar|he|fa|ur)(-|$)/i.test(this.#locale) ? "rtl" : "ltr";
    const main = element("div", "jsc-main");
    if (this.#config.showToolbar !== false) {
      const systemOptions = SYSTEMS.filter(([id]) => calendarSupported2(id)).map(
        ([value, label]) => ({ value: String(value), label: String(label) })
      );
      if (!systemOptions.some((x) => x.value === this.#system))
        systemOptions.push({ value: this.#system, label: this.#system });
      main.append(
        renderToolbar({
          appearance: this.#appearance,
          bag: this.#fields,
          period: this.#view === "year" ? yearRange3(this.#date, this.#system, this.#locale).label : this.#view === "month" ? monthRange4(this.#date, this.#system, this.#locale).label : this.#view === "day" ? formatDay8(this.#date, this.#locale, this.#system) : `${formatDay8(range.start, this.#locale, this.#system, { day: "numeric", month: "short" })} \u2013 ${formatDay8(addDays5(range.end, -1), this.#locale, this.#system, { day: "numeric", month: "short", year: "numeric" })}`,
          date: this.#date,
          dateLabel: formatDay8(this.#date, this.#locale, this.#system),
          locale: this.#locale,
          calendarSystem: this.#system,
          weekStartsOn: this.#weekStartsOn,
          view: this.#view,
          canCreate: this.#writable().length > 0 && this.#config.allowCreate !== false,
          onPrev: () => this.#navigate(-1),
          onNext: () => this.#navigate(1),
          onPrevEvent: () => this.#run(this.goToVisibleEvent(-1)),
          onNextEvent: () => this.#run(this.goToVisibleEvent(1)),
          onDate: (value) => this.#run(this.setDate(value)),
          onView: (v) => this.#run(this.setView(v)),
          onCreate: () => this.#create(this.#date),
          onSettings: () => this.#openSettings(systemOptions),
          onSources: this.#config.showFilters !== false ? () => this.#openPanel("sources") : void 0,
          onFilters: this.#config.showFilters !== false ? () => this.#openPanel("filters") : void 0,
          search: this.#search,
          onSearch: this.#view === "agenda" ? (value) => this.setSearch(value) : void 0,
          searchOpen: this.#view === "agenda" && this.#searchOpen,
          onSearchOpen: this.#view === "agenda" ? () => {
            this.#searchOpen = true;
            this.#render();
            this.root.querySelector('input[name="search"]')?.focus();
          } : void 0,
          onSearchClose: () => {
            this.#searchOpen = false;
            if (this.#search) this.setSearch("");
            else this.#render();
            this.root.querySelector('[data-jsc-focus="search-toggle"]')?.focus();
          }
        })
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
            onSearch: showTools && this.#view === "agenda" ? (value) => this.setSearch(value) : void 0,
            onSources: showPanels ? () => this.#openPanel("sources") : void 0,
            onFilters: showPanels ? () => this.#openPanel("filters") : void 0
          })
        );
    }
    const scroll = element("div", "jsc-view-scroll");
    const ctx = {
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
      eventColor: (e) => this.sources.states.get(e.sourceId)?.source.color ?? "#3976d5",
      canCreate: this.#writable().length > 0 && this.#config.allowCreate !== false,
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
      }
    };
    scroll.append(
      this.#view === "year" ? yearView(ctx) : this.#view === "month" ? monthView(ctx) : this.#view === "agenda" ? agendaView(ctx) : timeGridView(ctx)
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
        `${visible.length} / ${all.length} \xE9v\xE9nements \xB7 ${this.#zone}`
      )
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
      }
    });
    scroll.scrollTop = top;
    scroll.scrollLeft = left;
    if (focused) {
      const next = [
        ...this.root.querySelectorAll("[data-jsc-focus]")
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
};
function createCalendar(target, config = {}) {
  return new Calendar(target, config);
}

// packages/core/src/providers/holidays.ts
var NagerHolidayProvider = class {
  constructor(country = "FR", request = fetch) {
    this.country = country;
    this.request = request;
    if (!/^[A-Z]{2}$/.test(country))
      throw new TypeError("Expected country ISO alpha-2");
  }
  country;
  request;
  async list(query) {
    const first = Number(query.start.slice(0, 4)), last = Number(query.end.slice(0, 4));
    const result = [];
    for (let year = first; year <= last; year++) {
      const response = await this.request.call(
        globalThis,
        `https://date.nager.at/api/v3/PublicHolidays/${year}/${this.country}`,
        { signal: query.signal, credentials: "omit" }
      );
      if (!response.ok) throw new Error(`Holiday API: HTTP ${response.status}`);
      const rows = await response.json();
      if (!Array.isArray(rows)) throw new TypeError("Invalid holiday response");
      for (const row of rows) {
        if (typeof row?.date !== "string" || typeof row?.localName !== "string")
          continue;
        result.push({
          id: `${this.country}:${row.date}:${row.name ?? row.localName}`,
          title: row.localName,
          start: row.date,
          allDay: true,
          type: "holiday",
          location: this.country,
          permissions: { edit: false, delete: false, move: false }
        });
      }
    }
    return result;
  }
};

// packages/core/src/index.ts
export * from "@octolo/js-calendar-temporal";
export {
  Calendar,
  FilterEngine,
  MemoryEventProvider,
  NagerHolidayProvider,
  OctoloOverlayAdapter,
  RestEventProvider,
  adjacentVisibleEvent,
  calendarPage,
  canCreateSource,
  canEvent,
  createCalendar,
  createRestSource,
  eventKey,
  eventSchedule,
  isInfoEvent,
  mapEventFields,
  normalizeCalendarSystem,
  normalizeEvent,
  overlaps,
  readField
};
