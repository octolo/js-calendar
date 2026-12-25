import type {
  EventInput,
  EventProvider,
  EventQuery,
} from "@octolo/js-calendar";

const readonly = { edit: false, delete: false, move: false };
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function assertDay(value: string) {
  if (!DAY.test(value)) throw new TypeError(`Invalid civil date: ${value}`);
}

function addDay(day: string) {
  assertDay(day);
  const date = new Date(`${day}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + 1);
  return date.toISOString().slice(0, 10);
}

function daysInRange(start: string, end: string) {
  const days: string[] = [];
  for (let day = start; day < end; day = addDay(day)) days.push(day);
  return days;
}

function parisDay(instant: string) {
  const date = new Date(instant);
  if (Number.isNaN(date.getTime()))
    throw new TypeError(`Invalid instant: ${instant}`);
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function plainText(value: string) {
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function mapPool<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T) => Promise<R>,
  signal?: AbortSignal,
) {
  const result = new Array<R>(items.length);
  let next = 0;
  async function run() {
    while (next < items.length) {
      if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
      const index = next++;
      result[index] = await worker(items[index]!);
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, () => run()),
  );
  return result;
}

/** Official French public holidays. The demo never sends private calendar data. */
export class FrenchHolidayProvider implements EventProvider {
  constructor(
    readonly zone = "metropole",
    readonly request: typeof fetch = fetch,
  ) {
    if (!/^[a-z-]+$/.test(zone))
      throw new TypeError("Expected a French holiday zone");
  }
  async list(query: EventQuery): Promise<EventInput[]> {
    const response = await this.request.call(
      globalThis,
      `https://calendrier.api.gouv.fr/jours-feries/${this.zone}.json`,
      { signal: query.signal, credentials: "omit" },
    );
    if (!response.ok) throw new Error(`Holiday API: HTTP ${response.status}`);
    const rows: unknown = await response.json();
    if (!rows || typeof rows !== "object" || Array.isArray(rows))
      throw new TypeError("Invalid holiday response");
    const result: EventInput[] = [];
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
        permissions: readonly,
      });
    }
    return result;
  }
}

/** Official school vacations from data.education.gouv.fr, one academy. */
export class SchoolHolidayProvider implements EventProvider {
  constructor(
    readonly academy = "Paris",
    readonly request: typeof fetch = fetch,
  ) {
    if (!academy.trim()) throw new TypeError("Expected an academy name");
  }
  async list(query: EventQuery): Promise<EventInput[]> {
    const where = [
      `location="${this.academy.replaceAll('"', "")}"`,
      `start_date < "${query.end}"`,
      `end_date > "${query.start}"`,
      `population != "Enseignants"`,
    ].join(" and ");
    const url = new URL(
      "https://data.education.gouv.fr/api/explore/v2.1/catalog/datasets/fr-en-calendrier-scolaire/records",
    );
    url.searchParams.set("limit", "100");
    url.searchParams.set("where", where);
    const response = await this.request.call(globalThis, url, {
      signal: query.signal,
      credentials: "omit",
    });
    if (!response.ok)
      throw new Error(`School calendar API: HTTP ${response.status}`);
    const payload: unknown = await response.json();
    if (
      !payload ||
      typeof payload !== "object" ||
      !Array.isArray((payload as { results?: unknown }).results)
    )
      throw new TypeError("Invalid school calendar response");
    const result: EventInput[] = [];
    for (const row of (payload as { results: unknown[] }).results) {
      if (!row || typeof row !== "object") continue;
      const item = row as Record<string, unknown>;
      if (
        typeof item.description !== "string" ||
        typeof item.start_date !== "string" ||
        typeof item.end_date !== "string"
      )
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
        description: typeof item.zones === "string" ? item.zones : undefined,
        permissions: readonly,
      });
    }
    return result;
  }
}

/** Nominis saint of the day. One request per civil day, so the range stays bounded. */
export class NominisSaintProvider implements EventProvider {
  readonly #cache = new Map<string, EventInput>();
  constructor(
    readonly request: typeof fetch = fetch,
    readonly maxDays = 62,
  ) {}
  async list(query: EventQuery): Promise<EventInput[]> {
    const days = daysInRange(query.start, query.end);
    if (days.length > this.maxDays)
      throw new Error(
        "Les saints du jour se chargent sur une période d’au plus deux mois.",
      );
    const events = await mapPool(
      days,
      6,
      (day) => this.#saint(day, query.signal),
      query.signal,
    );
    return events;
  }
  async #saint(day: string, signal?: AbortSignal): Promise<EventInput> {
    const cached = this.#cache.get(day);
    if (cached) return cached;
    const [year, month, date] = day.split("-");
    const url = new URL("https://nominis.cef.fr/json/saintdujour.php");
    url.searchParams.set("jour", String(Number(date)));
    url.searchParams.set("mois", String(Number(month)));
    url.searchParams.set("annee", String(Number(year)));
    const response = await this.request.call(globalThis, url, {
      signal,
      credentials: "omit",
    });
    if (!response.ok) throw new Error(`Nominis API: HTTP ${response.status}`);
    const payload: unknown = await response.json();
    const saint =
      payload &&
      typeof payload === "object" &&
      (payload as { response?: { saintdujour?: unknown } }).response
        ?.saintdujour;
    if (!saint || typeof saint !== "object")
      throw new TypeError("Invalid Nominis response");
    const nom = (saint as { nom?: unknown }).nom;
    if (typeof nom !== "string" || !nom.trim())
      throw new TypeError("Invalid Nominis saint");
    const description = (saint as { description?: unknown }).description;
    const lien = (saint as { lien?: unknown }).lien;
    const event: EventInput = {
      id: `nominis:${day}`,
      title: nom,
      start: day,
      allDay: true,
      type: "saint",
      description:
        typeof description === "string" ? plainText(description) : undefined,
      location: "Nominis",
      permissions: readonly,
      metadata:
        typeof lien === "string"
          ? { url: lien.replace("http://", "https://") }
          : undefined,
    };
    this.#cache.set(day, event);
    return event;
  }
}
