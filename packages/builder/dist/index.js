// packages/builder/src/demo-data.ts
import { MemoryEventProvider, RestEventProvider } from "@octolo/js-calendar";

// packages/builder/src/demo-providers.ts
var readonly = { edit: false, delete: false, move: false };
var DAY = /^\d{4}-\d{2}-\d{2}$/;
function assertDay(value) {
  if (!DAY.test(value)) throw new TypeError(`Invalid civil date: ${value}`);
}
function addDay(day) {
  assertDay(day);
  const date = /* @__PURE__ */ new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}
function daysInRange(start, end) {
  const days = [];
  for (let day = start; day < end; day = addDay(day)) days.push(day);
  return days;
}
function parisDay(instant) {
  const date = new Date(instant);
  if (Number.isNaN(date.getTime()))
    throw new TypeError(`Invalid instant: ${instant}`);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(date);
}
function plainText(value) {
  return value.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}
async function mapPool(items, limit, worker, signal) {
  const result = new Array(items.length);
  let next = 0;
  async function run() {
    while (next < items.length) {
      if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
      const index = next++;
      result[index] = await worker(items[index]);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, () => run())
  );
  return result;
}
var FrenchHolidayProvider = class {
  constructor(zone = "metropole", request = fetch) {
    this.zone = zone;
    this.request = request;
    if (!/^[a-z-]+$/.test(zone))
      throw new TypeError("Expected a French holiday zone");
  }
  zone;
  request;
  async list(query) {
    const response = await this.request.call(
      globalThis,
      `https://calendrier.api.gouv.fr/jours-feries/${this.zone}.json`,
      { signal: query.signal, credentials: "omit" }
    );
    if (!response.ok) throw new Error(`Holiday API: HTTP ${response.status}`);
    const rows = await response.json();
    if (!rows || typeof rows !== "object" || Array.isArray(rows))
      throw new TypeError("Invalid holiday response");
    const result = [];
    for (const [date, title] of Object.entries(rows)) {
      if (!DAY.test(date) || typeof title !== "string") continue;
      if (date < query.start || date >= query.end) continue;
      result.push({
        id: `${this.zone}:${date}`,
        title,
        start: date,
        allDay: true,
        type: "holiday",
        location: this.zone,
        permissions: readonly
      });
    }
    return result;
  }
};
var SchoolHolidayProvider = class {
  constructor(academy = "Paris", request = fetch) {
    this.academy = academy;
    this.request = request;
    if (!academy.trim()) throw new TypeError("Expected an academy name");
  }
  academy;
  request;
  async list(query) {
    const where = [
      `location="${this.academy.replaceAll('"', "")}"`,
      `start_date < "${query.end}"`,
      `end_date > "${query.start}"`,
      `population != "Enseignants"`
    ].join(" and ");
    const url = new URL(
      "https://data.education.gouv.fr/api/explore/v2.1/catalog/datasets/fr-en-calendrier-scolaire/records"
    );
    url.searchParams.set("limit", "100");
    url.searchParams.set("where", where);
    const response = await this.request.call(globalThis, url, {
      signal: query.signal,
      credentials: "omit"
    });
    if (!response.ok)
      throw new Error(`School calendar API: HTTP ${response.status}`);
    const payload = await response.json();
    if (!payload || typeof payload !== "object" || !Array.isArray(payload.results))
      throw new TypeError("Invalid school calendar response");
    const result = [];
    for (const row of payload.results) {
      if (!row || typeof row !== "object") continue;
      const item = row;
      if (typeof item.description !== "string" || typeof item.start_date !== "string" || typeof item.end_date !== "string")
        continue;
      const start = parisDay(item.start_date);
      const end = parisDay(item.end_date);
      if (end <= start) continue;
      result.push({
        id: `${this.academy}:${item.annee_scolaire ?? ""}:${item.description}:${start}`,
        title: item.description,
        start,
        end,
        allDay: true,
        type: "vacation",
        location: this.academy,
        description: typeof item.zones === "string" ? item.zones : void 0,
        permissions: readonly
      });
    }
    return result;
  }
};
var NominisSaintProvider = class {
  constructor(request = fetch, maxDays = 62) {
    this.request = request;
    this.maxDays = maxDays;
  }
  request;
  maxDays;
  #cache = /* @__PURE__ */ new Map();
  async list(query) {
    const days = daysInRange(query.start, query.end);
    if (days.length > this.maxDays)
      throw new Error(
        "Les saints du jour se chargent sur une p\xE9riode d\u2019au plus deux mois."
      );
    const events = await mapPool(
      days,
      6,
      (day) => this.#saint(day, query.signal),
      query.signal
    );
    return events;
  }
  async #saint(day, signal) {
    const cached = this.#cache.get(day);
    if (cached) return cached;
    const [year, month, date] = day.split("-");
    const url = new URL("https://nominis.cef.fr/json/saintdujour.php");
    url.searchParams.set("jour", String(Number(date)));
    url.searchParams.set("mois", String(Number(month)));
    url.searchParams.set("annee", String(Number(year)));
    const response = await this.request.call(globalThis, url, {
      signal,
      credentials: "omit"
    });
    if (!response.ok) throw new Error(`Nominis API: HTTP ${response.status}`);
    const payload = await response.json();
    const saint = payload && typeof payload === "object" && payload.response?.saintdujour;
    if (!saint || typeof saint !== "object")
      throw new TypeError("Invalid Nominis response");
    const nom = saint.nom;
    if (typeof nom !== "string" || !nom.trim())
      throw new TypeError("Invalid Nominis saint");
    const description = saint.description;
    const lien = saint.lien;
    const event = {
      id: `nominis:${day}`,
      title: nom,
      start: day,
      allDay: true,
      type: "saint",
      description: typeof description === "string" ? plainText(description) : void 0,
      location: "Nominis",
      permissions: readonly,
      metadata: typeof lien === "string" ? { url: lien.replace("http://", "https://") } : void 0
    };
    this.#cache.set(day, event);
    return event;
  }
};

// packages/builder/src/demo-data.ts
var sampleEvents = [
  {
    id: "ca-1",
    title: "Conseil d\u2019administration",
    start: "2026-02-02T17:00:00+01:00",
    end: "2026-02-02T18:30:00+01:00",
    type: "CA",
    company: "Beta",
    location: "Visioconf\xE9rence",
    permissions: { edit: true, move: true }
  },
  {
    id: "ag-1",
    title: "Assembl\xE9e g\xE9n\xE9rale ordinaire",
    start: "2026-02-02T14:00:00+01:00",
    end: "2026-02-02T16:00:00+01:00",
    type: "AG",
    company: "Alpha",
    location: "Paris",
    permissions: {
      edit: false,
      move: false,
      resize: false,
      delete: false,
      respond: true
    },
    metadata: { participation: true }
  },
  {
    id: "co-1",
    title: "Comit\xE9 strat\xE9gique",
    start: "2026-02-02T09:00:00+01:00",
    end: "2026-02-02T10:00:00+01:00",
    type: "Comit\xE9",
    company: "Holding",
    location: "Si\xE8ge social"
  },
  {
    id: "overlap-same",
    title: "Point d\u2019\xE9quipe",
    start: "2026-02-02T09:00:00+01:00",
    end: "2026-02-02T10:00:00+01:00",
    type: "Comit\xE9",
    company: "Alpha",
    location: "Salle B"
  },
  {
    id: "overlap-cover",
    title: "Session pl\xE9ni\xE8re",
    start: "2026-02-02T13:30:00+01:00",
    end: "2026-02-02T16:30:00+01:00",
    type: "AG",
    company: "Holding",
    location: "Auditorium"
  },
  {
    id: "overlap-start",
    title: "Pr\xE9paration d\u2019AG",
    start: "2026-02-02T14:00:00+01:00",
    end: "2026-02-02T14:45:00+01:00",
    type: "AG",
    company: "Alpha"
  },
  {
    id: "overlap-offset",
    title: "Visio investisseurs",
    start: "2026-02-02T14:30:00+01:00",
    end: "2026-02-02T15:30:00+01:00",
    type: "AG",
    company: "Beta",
    location: "Visioconf\xE9rence"
  },
  {
    id: "overlap-identical",
    title: "Entretien annuel",
    start: "2026-02-02T17:00:00+01:00",
    end: "2026-02-02T18:30:00+01:00",
    type: "CA",
    company: "Alpha"
  },
  {
    id: "overlap-longer",
    title: "Comit\xE9 \xE9largi",
    start: "2026-02-02T17:30:00+01:00",
    end: "2026-02-02T19:15:00+01:00",
    type: "Comit\xE9",
    company: "Holding",
    location: "Si\xE8ge social"
  },
  {
    id: "ca-2",
    title: "Conseil d\u2019administration",
    start: "2026-02-06T14:00:00+01:00",
    end: "2026-02-06T16:00:00+01:00",
    type: "CA",
    company: "Alpha"
  },
  {
    id: "ag-2",
    title: "Assembl\xE9e extraordinaire",
    start: "2026-02-12T10:00:00+01:00",
    end: "2026-02-12T12:00:00+01:00",
    type: "AG",
    company: "Beta",
    permissions: { edit: false, move: false, delete: false }
  },
  {
    id: "co-2",
    title: "Comit\xE9 d\u2019audit",
    start: "2026-02-13T15:00:00+01:00",
    end: "2026-02-13T16:00:00+01:00",
    type: "Comit\xE9",
    company: "Alpha"
  },
  {
    id: "ca-3",
    title: "Conseil de cl\xF4ture",
    start: "2026-02-20T09:00:00+01:00",
    end: "2026-02-20T10:30:00+01:00",
    type: "CA",
    company: "Holding"
  },
  {
    id: "multi",
    title: "S\xE9minaire du groupe",
    start: "2026-02-23",
    end: "2026-02-26",
    allDay: true,
    type: "Comit\xE9",
    company: "Holding"
  },
  {
    id: "vote-1",
    title: "Vote du conseil",
    start: "2026-02-09",
    end: "2026-02-23",
    allDay: true,
    type: "AG",
    company: "Holding"
  },
  {
    id: "spring-1",
    title: "R\xE9union de printemps",
    start: "2026-04-15T10:00:00+02:00",
    end: "2026-04-15T11:00:00+02:00",
    type: "Comit\xE9",
    company: "Holding"
  }
];
var personalEvents = [
  {
    id: "p1",
    title: "Rendez-vous personnel",
    start: "2026-02-04T11:00:00+01:00",
    end: "2026-02-04T12:00:00+01:00",
    type: "Personnel",
    color: "#9472ac"
  },
  {
    id: "p2",
    title: "D\xE9placement",
    start: "2026-02-18",
    allDay: true,
    type: "Personnel",
    color: "#9472ac"
  }
];
var demoPublic = [
  {
    id: "s1",
    title: "Vacances scolaires (d\xE9mo)",
    start: "2026-02-14",
    end: "2026-02-22",
    allDay: true,
    type: "Info",
    color: "#b18934"
  },
  {
    id: "s2",
    title: "Journ\xE9e mondiale (d\xE9mo)",
    start: "2026-02-27",
    allDay: true,
    type: "Info",
    color: "#b18934"
  }
];
var companyTwoEvents = [
  {
    id: "n2-1",
    title: "Point Soci\xE9t\xE9 2",
    start: "2026-02-05T10:00:00+01:00",
    end: "2026-02-05T11:00:00+01:00",
    type: "Comit\xE9",
    company: "Soci\xE9t\xE9 2"
  },
  {
    id: "n2-2",
    title: "Atelier Soci\xE9t\xE9 2",
    start: "2026-02-11T14:00:00+01:00",
    end: "2026-02-11T16:00:00+01:00",
    type: "Comit\xE9",
    company: "Soci\xE9t\xE9 2"
  }
];
function demoSources() {
  const paginated = new RestEventProvider({
    endpoint: "https://demo.invalid/events",
    range: { startParam: "from", endParam: "to" },
    pagination: {
      type: "page",
      itemsPath: "data",
      totalPagesPath: "meta.pages",
      pageSize: 1
    },
    fetch: async (url) => {
      const u = new URL(String(url));
      const page = Number(u.searchParams.get("page") ?? 1), start = u.searchParams.get("from") ?? "", end = u.searchParams.get("to") ?? "";
      const rows = demoPublic.filter(
        (e) => e.start < end && (e.end ?? e.start) >= start
      );
      return new Response(
        JSON.stringify({
          data: rows.slice(page - 1, page),
          meta: { pages: Math.max(1, rows.length) }
        }),
        { headers: { "Content-Type": "application/json" } }
      );
    }
  });
  return [
    {
      id: "octolo",
      label: "Octolo",
      provider: new MemoryEventProvider(personalEvents),
      editable: true,
      creatable: true,
      color: "#69dfa4"
    },
    {
      id: "governance",
      label: "Soci\xE9t\xE9 N",
      provider: new MemoryEventProvider(sampleEvents),
      editable: true,
      creatable: true,
      color: "#4279b4"
    },
    {
      id: "company-2",
      label: "Soci\xE9t\xE9 2",
      provider: new MemoryEventProvider(companyTwoEvents),
      editable: true,
      creatable: true,
      color: "#273583"
    },
    {
      id: "public-demo",
      label: "Flux public (simulation REST)",
      provider: paginated,
      editable: false,
      creatable: false,
      color: "#bf9346"
    },
    {
      id: "holidays-fr",
      label: "Jours f\xE9ri\xE9s FR (API r\xE9elle)",
      provider: new FrenchHolidayProvider("metropole"),
      enabled: false,
      editable: false,
      creatable: false,
      color: "#b56258",
      cacheMs: 36e5
    },
    {
      id: "school-paris",
      label: "Vacances scolaires Paris (API r\xE9elle)",
      provider: new SchoolHolidayProvider("Paris"),
      enabled: false,
      editable: false,
      creatable: false,
      color: "#3d8f78",
      cacheMs: 36e5
    },
    {
      id: "saints",
      label: "Saints du jour (Nominis)",
      provider: new NominisSaintProvider(),
      enabled: false,
      editable: false,
      creatable: false,
      display: "info",
      color: "#7a5ea7",
      cacheMs: 36e5
    }
  ];
}
export {
  demoSources,
  personalEvents,
  sampleEvents
};
