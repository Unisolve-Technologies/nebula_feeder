import { ApiError, http } from "@/lib/http";
import type { Feeder, FeederFilters, FeederSource } from "./types";

const matches = (f: Feeder, { status, search }: FeederFilters) =>
  (!status || f.status === status) &&
  (!search ||
    `${f.name} ${f.location}`.toLowerCase().includes(search.toLowerCase()));

const toQuery = (filters: FeederFilters) => {
  const params = new URLSearchParams();
  if (filters.status) params.set("status", filters.status);
  if (filters.search) params.set("search", filters.search);
  const qs = params.toString();
  return qs ? `?${qs}` : "";
};

export const createHttpSource = (baseUrl: string): FeederSource => ({
  list: (filters, signal) =>
    http(baseUrl, `/feeders${toQuery(filters)}`, { signal }),
  get: (id, signal) => http(baseUrl, `/feeders/${id}`, { signal }),
  create: (input) =>
    http(baseUrl, "/feeders", { method: "POST", body: JSON.stringify(input) }),
  update: (id, patch) =>
    http(baseUrl, `/feeders/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),
  remove: (id) => http(baseUrl, `/feeders/${id}`, { method: "DELETE" }),
});

// In-memory stand-in so the UI runs before a backend exists.
export const createMockSource = (): FeederSource => {
  const now = () => new Date().toISOString();
  const seed = (
    id: string,
    name: string,
    location: string,
    status: Feeder["status"],
    levelPct: number,
    enabled: boolean,
  ): Feeder => ({ id, name, location, status, levelPct, enabled, updatedAt: now() });

  let rows: Feeder[] = [
    seed("f1", "North Barn A", "Barn 1", "online", 82, true),
    seed("f2", "North Barn B", "Barn 1", "online", 41, true),
    seed("f3", "East Paddock", "Paddock 3", "maintenance", 12, false),
    seed("f4", "South Pen", "Pen 2", "offline", 0, false),
  ];
  const wait = (ms = 450) => new Promise((r) => setTimeout(r, ms));
  const find = (id: string) => {
    const row = rows.find((r) => r.id === id);
    if (!row) throw new ApiError(404, "Feeder not found");
    return row;
  };

  return {
    async list(filters) {
      await wait();
      return rows.filter((r) => matches(r, filters)).map((r) => ({ ...r }));
    },
    async get(id) {
      await wait();
      return { ...find(id) };
    },
    async create(input) {
      await wait();
      const row: Feeder = {
        ...input,
        id: crypto.randomUUID(),
        status: "offline",
        levelPct: 0,
        enabled: false,
        updatedAt: now(),
      };
      rows = [row, ...rows];
      return { ...row };
    },
    async update(id, patch) {
      await wait();
      const next = { ...find(id), ...patch, updatedAt: now() };
      rows = rows.map((r) => (r.id === id ? next : r));
      return { ...next };
    },
    async remove(id) {
      await wait();
      find(id);
      rows = rows.filter((r) => r.id !== id);
    },
  };
};

const baseUrl = import.meta.env.VITE_API_URL;
export const feedersApi: FeederSource = baseUrl
  ? createHttpSource(baseUrl)
  : createMockSource();
