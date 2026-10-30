// HAND-WRITTEN from the Host directory brief (the spec was not reachable). Replace with generated
// types via `npm run api:types` once the backend is running.
export type Presence = "online" | "offline" | "busy";
export type Gender = "male" | "female" | "other";

export interface DirectoryHost {
  userId: string;
  customerCode: string;
  /** The name callers see. */
  nickName: string | null;
  /** The real name. */
  name: string | null;
  phone: string;
  gender: Gender | null;
  languages: string[];
  avatarUrl: string | null;
  presence: Presence;
  /** Set only when busy. */
  currentCallId: string | null;
  /** Set only when online (Indian time). */
  lastSeenAt: string | null;
  isSuspended: boolean;
  accountStatus: string;
  approvedAt: string;
}

/** Always for all hosts, whatever the other filters are. */
export interface DirectoryCounts {
  total: number;
  online: number;
  busy: number;
  offline: number;
}

export interface DirectoryPage {
  items: DirectoryHost[];
  nextCursor: string | null;
  counts: DirectoryCounts;
}

export interface DirectoryFilters {
  presence?: Presence;
  q?: string;
  gender?: Gender;
  language?: string;
  suspended?: boolean;
}
