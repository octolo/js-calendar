import type {
  EventInput,
  EventProvider,
  EventQuery,
  EventSource,
  RestSourceConfig,
} from "../model/types.ts";
import { mapEventFields, readField } from "../model/events.ts";
export interface PaginationOptions {
  type: "none" | "page" | "offset" | "cursor" | "next";
  pageParam?: string;
  offsetParam?: string;
  limitParam?: string;
  cursorParam?: string;
  pageSize?: number;
  firstPage?: number;
  itemsPath?: string;
  totalPath?: string;
  totalPagesPath?: string;
  nextPath?: string;
  maxPages?: number;
}
export interface RestOptions {
  endpoint: string;
  baseUrl?: string;
  range?: {
    startParam?: string;
    endParam?: string;
    format?: "day" | "instant";
  };
  pagination?: PaginationOptions;
  params?: Record<string, string>;
  headers?: HeadersInit;
  credentials?: RequestCredentials;
  fetch?: typeof fetch;
  map?: (raw: unknown) => EventInput;
  searchParam?: string;
  searchUrl?: string;
  fields?: Record<string, string>;
}
export function createRestSource(config: RestSourceConfig): EventSource {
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
      pagination:
        config.pagination ??
        (config.itemsPath
          ? { type: "none", itemsPath: config.itemsPath }
          : undefined),
      params: config.params,
      headers: config.headers,
      credentials: config.credentials,
      fetch: config.fetch,
      map: config.map,
      searchParam: config.searchParam,
      fields: config.fields,
    }),
  };
}
export class RestEventProvider implements EventProvider {
  constructor(readonly options: RestOptions) {}
  async list(query: EventQuery): Promise<EventInput[]> {
    const o = this.options,
      p = o.pagination ?? { type: "none" },
      limit = p.pageSize ?? 100,
      max = p.maxPages ?? 100;
    if (
      !Number.isSafeInteger(limit) ||
      limit < 1 ||
      !Number.isSafeInteger(max) ||
      max < 1
    )
      throw new RangeError("Invalid pagination limits");
    const base = new URL(
      query.search && o.searchUrl ? o.searchUrl : o.endpoint,
      o.baseUrl ??
        (typeof document !== "undefined" ? document.baseURI : undefined),
    );
    if (!["http:", "https:"].includes(base.protocol))
      throw new TypeError("REST requires HTTP(S)");
    const url = new URL(base);
    Object.entries(o.params ?? {}).forEach(([k, v]) =>
      url.searchParams.set(k, v),
    );
    if (o.range) {
      url.searchParams.set(
        o.range.startParam ?? "from",
        o.range.format === "instant" ? query.instantStart : query.start,
      );
      url.searchParams.set(
        o.range.endParam ?? "to",
        o.range.format === "instant" ? query.instantEnd : query.end,
      );
    }
    const searchParam = o.searchParam ?? query.searchParam;
    if (searchParam && query.search)
      url.searchParams.set(searchParam, query.search);
    let nextUrl: URL | undefined = url,
      page = p.firstPage ?? 1,
      offset = 0,
      cursor: string | undefined;
    const seen = new Set<string>(),
      events: EventInput[] = [];
    for (let i = 0; i < max && nextUrl; i++) {
      query.signal?.throwIfAborted();
      const request: URL = new URL(nextUrl);
      if (p.type !== "none" && p.type !== "next")
        request.searchParams.set(p.limitParam ?? "limit", String(limit));
      if (p.type === "page")
        request.searchParams.set(p.pageParam ?? "page", String(page));
      if (p.type === "offset")
        request.searchParams.set(p.offsetParam ?? "offset", String(offset));
      if (p.type === "cursor" && cursor !== undefined)
        request.searchParams.set(p.cursorParam ?? "cursor", cursor);
      if (seen.has(request.href)) throw new Error("Pagination loop detected");
      seen.add(request.href);
      const response = await (o.fetch ?? fetch)(request, {
        signal: query.signal,
        headers: o.headers,
        credentials: o.credentials ?? "same-origin",
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const json: unknown = await response.json();
      const rows = p.itemsPath ? readField(json, p.itemsPath) : json;
      if (!Array.isArray(rows))
        throw new TypeError("Response items are not an array");
      events.push(
        ...rows.map((raw) => {
          const mapped = o.fields ? mapEventFields(raw, o.fields) : raw;
          return o.map ? o.map(mapped) : (mapped as EventInput);
        }),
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
        const pages = p.totalPagesPath
          ? Number(readField(json, p.totalPagesPath))
          : NaN;
        if (Number.isFinite(total) && events.length >= total) return events;
        if (
          p.type === "page" &&
          Number.isFinite(pages) &&
          page - (p.firstPage ?? 1) + 1 >= pages
        )
          return events;
        if (
          !rows.length ||
          (!Number.isFinite(total) &&
            !Number.isFinite(pages) &&
            rows.length < limit)
        )
          return events;
        if (p.type === "page") page++;
        else offset += rows.length;
        nextUrl = url;
      }
    }
    throw new Error(`Pagination incomplete (maxPages=${max})`);
  }
}
