export type FeederStatus = "online" | "offline" | "maintenance";

export interface Feeder {
  id: string;
  name: string;
  location: string;
  status: FeederStatus;
  levelPct: number;
  enabled: boolean;
  updatedAt: string;
}

export interface FeederFilters {
  status?: FeederStatus;
  search?: string;
}

export type NewFeeder = Pick<Feeder, "name" | "location">;
export type FeederPatch = Partial<
  Pick<Feeder, "name" | "location" | "enabled">
>;

export interface FeederSource {
  list(filters: FeederFilters, signal?: AbortSignal): Promise<Feeder[]>;
  get(id: string, signal?: AbortSignal): Promise<Feeder>;
  create(input: NewFeeder): Promise<Feeder>;
  update(id: string, patch: FeederPatch): Promise<Feeder>;
  remove(id: string): Promise<void>;
}
