import type { EventInput, EventProvider, EventQuery } from "../model/types.ts";
/** Explicitly opt in. Provider only sends country and year, never private calendar data. */
export class NagerHolidayProvider implements EventProvider {
  constructor(
    readonly country = "FR",
    readonly request: typeof fetch = fetch,
  ) {
    if (!/^[A-Z]{2}$/.test(country))
      throw new TypeError("Expected country ISO alpha-2");
  }
  async list(query: EventQuery): Promise<EventInput[]> {
    const first = Number(query.start.slice(0, 4)),
      last = Number(query.end.slice(0, 4));
    const result: EventInput[] = [];
    for (let year = first; year <= last; year++) {
      const response = await this.request.call(
        globalThis,
        `https://date.nager.at/api/v3/PublicHolidays/${year}/${this.country}`,
        { signal: query.signal, credentials: "omit" },
      );
      if (!response.ok) throw new Error(`Holiday API: HTTP ${response.status}`);
      const rows: unknown = await response.json();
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
          permissions: { edit: false, delete: false, move: false },
        });
      }
    }
    return result;
  }
}
