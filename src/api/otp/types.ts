// HAND-WRITTEN from the OTP history brief, because the OpenAPI spec was not reachable when
// this was built. Once the backend is running, run `npm run api:types` and replace these
// with Data<...> types from the generated schema. Times are Indian time (+05:30).
import type { DeviceType, OtpState, SmsStatus } from "@/lib/directory";

export interface OtpLog {
  id: string;
  phone: string;
  countryCode: string;
  phoneNumber: string;
  /** Exactly what the app sent. Not verified: information only. */
  deviceId: string | null;
  deviceType: DeviceType | null;
  ip: string | null;
  smsStatus: SmsStatus;
  smsError: string | null;
  sentAt: string | null;
  createdAt: string;
  expiresAt: string;
  verifiedAt: string | null;
  state: OtpState;
  /** The code is kept for 7 days by default, then wiped. */
  codeAvailable: boolean;
  /** The live account that owns the number, if there is one. */
  userId: string | null;
  customerCode: string | null;
}

export interface OtpLogPage {
  items: OtpLog[];
  nextCursor: string | null;
}

export interface OtpFilters {
  q?: string;
  deviceId?: string;
  deviceType?: DeviceType;
  status?: SmsStatus;
  verified?: boolean;
  from?: string;
  to?: string;
}

/** Treat like a password: hold it in component state only. */
export interface OtpCode {
  id: string;
  phone: string;
  code: string;
  expiresAt: string;
  usable: boolean;
}
