// HAND-WRITTEN from the Users brief (the spec was not reachable). Replace with generated types
// via `npm run api:types` once the backend is running. Wallet balance is rupees, never coins.
import type { DeviceType } from "@/lib/directory";

export type UserStatus = "active" | "blocked" | "suspended";

export interface UserItem {
  id: string;
  customerCode: string;
  name: string | null;
  phone: string;
  countryCode: string;
  phoneNumber: string;
  language: string | null;
  status: UserStatus;
  isHost: boolean;
  isDeleted: boolean;
  /** The latest login. */
  deviceId: string | null;
  deviceType: DeviceType | null;
  lastLoginAt: string | null;
  joinedAt: string;
  walletBalance: number;
}

export interface UserPage {
  items: UserItem[];
  nextCursor: string | null;
}

export interface UserFilters {
  q?: string;
  status?: UserStatus;
  isHost?: boolean;
  includeDeleted?: boolean;
  from?: string;
  to?: string;
}
