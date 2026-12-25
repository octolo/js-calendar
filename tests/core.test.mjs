import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeEvent,
  overlaps,
  canEvent,
  canCreateSource,
  eventKey,
  eventSchedule,
  FilterEngine,
  MemoryEventProvider,
  RestEventProvider,
  createRestSource,
  NagerHolidayProvider,
  calendarPage,
  adjacentVisibleEvent,
} from "../packages/core/dist/index.js";
const query = {
  start: "2026-02-01",
  end: "2026-03-01",
  timeZone: "UTC",
  instantStart: "2026-02-01T00:00:00.000Z",
  instantEnd: "2026-03-01T00:00:00.000Z",
};
const raw = (id, fields = {}) => ({
  id,
  title: "Événement " + id,
  start: "2026-02-02",
  ...fields,
});
test("normalization: offset required, all-day interval exclusive and source namespaced", () => {
  const e = normalizeEvent(raw("1"), "a");
  assert.equal(e.end, "2026-02-03");
  assert.equal(e.allDay, true);
  assert.notEqual(eventKey(e), eventKey(normalizeEvent(raw("1"), "b")));
  assert.throws(
    () => normalizeEvent(raw("x", { start: "2026-02-02T14:00" }), "a"),
    /offset/,
  );
  assert.throws(
    () => normalizeEvent(raw("x", { end: "2026-02-02" }), "a"),
    /exclusive/,
  );
  assert.equal(
    normalizeEvent(raw("info", { display: "info" }), "a").display,
    "info",
  );
  assert.throws(
    () => normalizeEvent(raw("bad", { display: "note" }), "a"),
    /display/,
  );
});
test("eventSchedule shows clock time or the multi-day period", () => {
  assert.equal(
    eventSchedule(
      normalizeEvent(
        raw("t", {
          start: "2026-02-02T09:00:00+01:00",
          end: "2026-02-02T10:00:00+01:00",
          allDay: false,
        }),
        "a",
      ),
      "fr-FR",
      "Europe/Paris",
    ),
    "09:00 – 10:00",
  );
  assert.equal(
    eventSchedule(
      normalizeEvent(
        raw("v", { start: "2026-02-09", end: "2026-02-23", allDay: true }),
        "a",
      ),
      "fr-FR",
      "Europe/Paris",
    ),
    "9 février 2026 – 22 février 2026",
  );
});
test("overlap includes events spanning the period and excludes end boundary", () => {
  assert.equal(
    overlaps(
      normalizeEvent(raw("1", { start: "2026-01-31", end: "2026-02-03" }), "a"),
      query,
      "UTC",
    ),
    true,
  );
  assert.equal(
    overlaps(
      normalizeEvent(raw("2", { start: "2026-01-30", end: "2026-02-01" }), "a"),
      query,
      "UTC",
    ),
    false,
  );
  assert.equal(
    overlaps(
      normalizeEvent(raw("3", { start: "2026-03-01T00:00:00Z" }), "a"),
      query,
      "UTC",
    ),
    false,
  );
});
test("event-specific permission overrides and read-only source", () => {
  const provider = new MemoryEventProvider();
  const source = { id: "a", label: "SaaS", editable: true, provider };
  const invited = normalizeEvent(
    raw("1", { permissions: { edit: false, move: false, respond: true } }),
    "a",
  );
  assert.equal(canEvent(source, invited, "move"), false);
  assert.equal(canEvent(source, invited, "respond"), true);
  assert.equal(
    canEvent(
      { ...source, editable: false },
      normalizeEvent(raw("2"), "a"),
      "edit",
    ),
    false,
  );
  assert.equal(canEvent(source, normalizeEvent(raw("3"), "a"), "move"), true);
  assert.equal(
    canEvent(
      { ...source, permissions: { move: false } },
      normalizeEvent(raw("3", { permissions: { move: true } }), "a"),
      "move",
    ),
    false,
  );
});
test("source create permission follows editable, creatable and provider.create", () => {
  const provider = new MemoryEventProvider();
  const source = { id: "a", label: "Octolo", editable: true, provider };
  assert.equal(canCreateSource(source), true);
  assert.equal(canCreateSource({ ...source, creatable: false }), false);
  assert.equal(
    canCreateSource({ ...source, editable: false, creatable: true }),
    true,
  );
  assert.equal(canCreateSource({ ...source, editable: false }), false);
  assert.equal(canCreateSource({ ...source, display: "info" }), false);
  assert.equal(
    canCreateSource({ ...source, permissions: { edit: false } }),
    false,
  );
  assert.equal(
    canCreateSource({
      ...source,
      provider: { list: () => [] },
    }),
    false,
  );
});
test("cross-filters preserve exact combination when grouping is inverted", () => {
  const dimensions = [
    { id: "type", label: "Type" },
    { id: "company", label: "Société" },
  ];
  const events = [
    ["CA", "Alpha"],
    ["AG", "Alpha"],
    ["CA", "Beta"],
    ["AG", "Beta"],
  ].map(([type, company], i) =>
    normalizeEvent(raw(String(i), { type, company }), "saas"),
  );
  const f = new FilterEngine(dimensions, ["type", "company"]);
  const root = f.tree(events);
  const ca = root.find((n) => n.label === "CA");
  const alpha = [...ca.children.values()].find((n) => n.label === "Alpha");
  f.setLeaves(alpha.leaves, false);
  assert.deepEqual(
    events.filter((e) => f.matches(e)).map((e) => e.id),
    ["1", "2", "3"],
  );
  f.setOrder(["company", "type"]);
  assert.deepEqual(
    events.filter((e) => f.matches(e)).map((e) => e.id),
    ["1", "2", "3"],
  );
  const tree = f.tree(events);
  const alphaParent = tree.find((n) => n.label === "Alpha");
  assert.equal(alphaParent.leaves.filter((k) => f.isEnabled(k)).length, 1);
});
test("multi-valued dimension: any selected combination matches, missing values retained", () => {
  const f = new FilterEngine([{ id: "tags", label: "Tags" }]);
  const event = normalizeEvent(raw("x", { tags: ["a", "b"] }), "s");
  f.setLeaves(f.tree([event]).find((x) => x.label === "a").leaves, false);
  assert.equal(f.matches(event), true);
  assert.equal(
    f.tree([normalizeEvent(raw("z"), "s")])[0].label,
    "Non renseigné",
  );
});
test("memory CRUD and isolation of input copies", () => {
  const input = raw("one", { metadata: { foo: "bar" } }),
    provider = new MemoryEventProvider([input]);
  input.metadata.foo = "other";
  assert.equal(provider.list(query)[0].metadata.foo, "bar");
  provider.update("one", { title: "Modifié" });
  assert.equal(provider.list(query)[0].title, "Modifié");
  provider.create(raw("two"));
  assert.equal(provider.list(query).length, 2);
  provider.remove("one");
  assert.deepEqual(
    provider.list(query).map((x) => x.id),
    ["two"],
  );
});
const json = (body) =>
  new Response(JSON.stringify(body), {
    headers: { "Content-Type": "application/json" },
  });
test("REST page pagination, custom mapping and query interval", async () => {
  const requests = [];
  const provider = new RestEventProvider({
    endpoint: "https://demo.invalid/events",
    range: { startParam: "begin", endParam: "finish" },
    pagination: {
      type: "page",
      itemsPath: "data",
      totalPagesPath: "meta.pages",
      pageSize: 1,
    },
    map: (r) => raw(r.key),
    fetch: async (url) => {
      const u = new URL(String(url));
      requests.push(u);
      return json({
        data: [{ key: u.searchParams.get("page") }],
        meta: { pages: 3 },
      });
    },
  });
  const events = await provider.list(query);
  assert.deepEqual(
    events.map((x) => x.id),
    ["1", "2", "3"],
  );
  assert.equal(requests[0].searchParams.get("begin"), query.start);
  assert.equal(requests[0].searchParams.get("finish"), query.end);
});
test("REST offset and cursor pagination", async () => {
  const offset = new RestEventProvider({
    endpoint: "https://demo.invalid/events",
    pagination: {
      type: "offset",
      pageSize: 2,
      itemsPath: "items",
      totalPath: "total",
    },
    fetch: async (url) => {
      const i = Number(new URL(String(url)).searchParams.get("offset"));
      return json({
        items: [raw("1"), raw("2"), raw("3")].slice(i, i + 2),
        total: 3,
      });
    },
  });
  assert.equal((await offset.list(query)).length, 3);
  const cursor = new RestEventProvider({
    endpoint: "https://demo.invalid/events",
    pagination: { type: "cursor", itemsPath: "items", nextPath: "nextCursor" },
    fetch: async (url) =>
      new URL(String(url)).searchParams.has("cursor")
        ? json({ items: [raw("2")], nextCursor: null })
        : json({ items: [raw("1")], nextCursor: "abc" }),
  });
  assert.deepEqual(
    (await cursor.list(query)).map((x) => x.id),
    ["1", "2"],
  );
});
test("REST next links, loop detection, incomplete pagination and origin restriction", async () => {
  const next = new RestEventProvider({
    endpoint: "https://demo.invalid/events",
    pagination: { type: "next", itemsPath: "data" },
    fetch: async (url) =>
      json(
        new URL(String(url)).searchParams.has("p")
          ? { data: [raw("2")] }
          : { data: [raw("1")], next: "/events?p=2" },
      ),
  });
  assert.equal((await next.list(query)).length, 2);
  const loop = new RestEventProvider({
    endpoint: "https://demo.invalid/events",
    pagination: { type: "next", itemsPath: "data" },
    fetch: async () => json({ data: [], next: "/events" }),
  });
  await assert.rejects(loop.list(query), /loop/);
  const bad = new RestEventProvider({
    endpoint: "https://demo.invalid/events",
    pagination: { type: "next", itemsPath: "data" },
    fetch: async () =>
      json({ data: [], next: "https://private.invalid/events" }),
  });
  await assert.rejects(bad.list(query), /Cross-origin/);
  const max = new RestEventProvider({
    endpoint: "https://demo.invalid/events",
    pagination: { type: "page", pageSize: 1, maxPages: 1 },
    fetch: async () => json([raw("x")]),
  });
  await assert.rejects(max.list(query), /incomplete/);
});
test("REST search uses a configurable query argument", async () => {
  const requests = [];
  const provider = new RestEventProvider({
    endpoint: "https://demo.invalid/events",
    searchParam: "q",
    fetch: async (url) => {
      requests.push(new URL(String(url)));
      return json([raw("1")]);
    },
  });
  await provider.list({ ...query, search: "conseil" });
  assert.equal(requests[0].searchParams.get("q"), "conseil");
  await provider.list(query);
  assert.equal(requests[1].searchParams.has("q"), false);
  const mapped = new RestEventProvider({
    endpoint: "https://demo.invalid/events",
    fetch: async (url) => {
      requests.push(new URL(String(url)));
      return json([]);
    },
  });
  await mapped.list({ ...query, search: "ag", searchParam: "search" });
  assert.equal(requests[2].searchParams.get("search"), "ag");
});
test("REST field maps locate event data per source", async () => {
  const provider = new RestEventProvider({
    endpoint: "https://demo.invalid/crm",
    searchUrl: "https://demo.invalid/crm/search",
    searchParam: "q",
    pagination: { type: "none", itemsPath: "results" },
    fields: {
      id: "uuid",
      title: "name",
      start: "period.begin",
      end: "period.finish",
      location: "place.label",
    },
    fetch: async (url) => {
      const href = String(url);
      return json({
        results: [
          {
            uuid: href.includes("/search") ? "s1" : "e1",
            name: href.includes("q=ag") ? "Assemblée" : "Conseil",
            period: {
              begin: "2026-02-02T14:00:00+01:00",
              finish: "2026-02-02T16:00:00+01:00",
            },
            place: { label: "Paris" },
          },
        ],
      });
    },
  });
  const listed = await provider.list(query);
  assert.equal(listed[0].id, "e1");
  assert.equal(listed[0].title, "Conseil");
  assert.equal(listed[0].start, "2026-02-02T14:00:00+01:00");
  assert.equal(listed[0].location, "Paris");
  const found = await provider.list({ ...query, search: "ag" });
  assert.equal(found[0].id, "s1");
  assert.equal(found[0].title, "Assemblée");
  const source = createRestSource({
    id: "crm",
    label: "CRM",
    url: "https://demo.invalid/crm",
    fields: { id: "uuid", title: "name", start: "begin" },
  });
  assert.equal(source.id, "crm");
  assert.equal(source.provider instanceof RestEventProvider, true);
});
test("REST respects abort", async () => {
  const controller = new AbortController();
  controller.abort();
  let called = false;
  const provider = new RestEventProvider({
    endpoint: "https://demo.invalid",
    fetch: async () => {
      called = true;
      return json([]);
    },
  });
  await assert.rejects(provider.list({ ...query, signal: controller.signal }));
  assert.equal(called, false);
});
test("calendarPage returns the Gregorian February grid and week offset", () => {
  const monday = calendarPage({
    calendarSystem: "gregorian",
    format: "month",
    date: "2026-02-02",
  });
  assert.equal(monday.calendarSystem, "gregory");
  assert.equal(monday.days[0], "2026-01-26");
  assert.equal(monday.days.at(-1), "2026-03-01");
  assert.equal(monday.range.start, "2026-01-26");
  assert.equal(monday.range.end, "2026-03-02");
  assert.equal(monday.month.start, "2026-02-01");
  assert.equal(monday.weekStartsOn, 1);
  const tuesday = calendarPage({
    calendarSystem: "gregory",
    view: "month",
    date: "2026-02-02",
    weekStartsOn: 2,
  });
  assert.equal(tuesday.days[0], "2026-01-27");
  assert.equal(tuesday.days.at(-1), "2026-03-02");
  const week = calendarPage({
    format: "week",
    date: "2026-02-02",
    weekStartsOn: 2,
  });
  assert.deepEqual(week.days, [
    "2026-01-27",
    "2026-01-28",
    "2026-01-29",
    "2026-01-30",
    "2026-01-31",
    "2026-02-01",
    "2026-02-02",
  ]);
  const year = calendarPage({
    format: "year",
    date: "2026-02-02",
  });
  assert.equal(year.range.start, "2026-01-01");
  assert.equal(year.range.end, "2027-01-01");
  assert.equal(year.days.length, 365);
  assert.equal(year.label, "2026");
});
test("adjacentVisibleEvent skips the current page and empty gaps", () => {
  const range = { start: "2026-03-01", end: "2026-04-01" };
  const events = [
    normalizeEvent(raw("jan", { start: "2026-01-20" }), "a"),
    normalizeEvent(raw("mar", { start: "2026-03-12" }), "a"),
    normalizeEvent(raw("apr", { start: "2026-04-15" }), "a"),
  ];
  assert.equal(adjacentVisibleEvent(events, range, "UTC", 1)?.id, "apr");
  assert.equal(adjacentVisibleEvent(events, range, "UTC", -1)?.id, "jan");
});
test("holiday connector exposes read-only all-day events; mocked HTTP only", async () => {
  const called = [];
  const provider = new NagerHolidayProvider("FR", async (url, options) => {
    called.push([url, options]);
    return json([{ date: "2026-02-02", localName: "Test", name: "Test" }]);
  });
  const events = await provider.list(query);
  assert.equal(events[0].allDay, true);
  assert.equal(events[0].permissions.move, false);
  assert.match(called[0][0], /PublicHolidays\/2026\/FR$/);
  assert.equal(called[0][1].credentials, "omit");
});
