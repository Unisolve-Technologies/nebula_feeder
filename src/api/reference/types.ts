export interface Language {
  id: string;
  /** ISO 639 code, e.g. hi, ta, bho. */
  code: string;
  name: string;
  nativeName: string | null;
  /** One of the 22 languages of the Eighth Schedule. */
  isScheduled: boolean;
  isActive?: boolean;
}

export interface GeoState {
  id: string;
  /** ISO 3166-2:IN suffix, e.g. MH. */
  code: string;
  name: string;
  type: "state" | "union_territory";
  isActive?: boolean;
  districtCount?: number;
}

export interface District {
  id: string;
  name: string;
}
