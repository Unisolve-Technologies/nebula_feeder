// Pure helpers for the OTP history, Users and Host directory screens. No React and no "@/"
// imports, so they run under plain Vitest.
import { ApiError } from "./http";
import { parseIst } from "./ist";
import { firstDetailMessage, isIsoDate } from "./revenue";

// ---------- URL params ----------

/** A query value that must be one of a fixed set; anything else means "no filter". */
export function oneOf<T extends string>(value: string | null, allowed: readonly T[]): T | undefined {
  return allowed.find((a) => a === value);
}

/** "true"/"false" in the URL to a boolean filter; anything else is "not set". */
export function parseBool(value: string | null): boolean | undefined {
  return value === "true" ? true : value === "false" ? false : undefined;
}

// ---------- search boxes ----------

/** Phone search input: only digits, with an optional leading "+". */
export function sanitizePhoneInput(raw: string): string {
  const trimmed = raw.trim();
  const plus = trimmed.startsWith("+") ? "+" : "";
  return plus + trimmed.replace(/\D/g, "");
}

/** The phone search value to send, or undefined until it has 3 to 15 digits. */
export function phoneQuery(raw: string): string | undefined {
  const cleaned = sanitizePhoneInput(raw);
  const digits = cleaned.replace(/\D/g, "").length;
  return digits >= 3 && digits <= 15 ? cleaned : undefined;
}

/** The users search value to send, or undefined until it has 2 characters. */
export function userQuery(raw: string): string | undefined {
  const t = raw.trim();
  return t.length >= 2 ? t : undefined;
}

/** The host search value to send (any non-empty text). */
export function hostQuery(raw: string): string | undefined {
  const t = raw.trim();
  return t === "" ? undefined : t;
}

// ---------- dates ----------

/** A message when the day range is unusable, or null. Both days are optional. */
export function validateDays(from: string | undefined, to: string | undefined): string | null {
  if (from && !isIsoDate(from)) return "“From” must be a date (YYYY-MM-DD).";
  if (to && !isIsoDate(to)) return "“To” must be a date (YYYY-MM-DD).";
  if (from && to && to < from) return "“To” cannot be before “From”.";
  return null;
}

/** The message under the filters for a rejected request: a 422 names the bad field, a 400 explains itself. */
export function filterErrorMessage(error: unknown): string | null {
  if (!(error instanceof ApiError)) return null;
  if (error.status === 422) return firstDetailMessage(error.details) ?? "One of the filters has a wrong format.";
  if (error.status === 400) return error.message || "Those filters are not allowed.";
  return null;
}

// ---------- badges ----------

export type BadgeTone = "success" | "info" | "light" | "error" | "warning" | "dark";

export interface BadgeSpec {
  label: string;
  tone: BadgeTone;
}

export const OTP_STATES = ["verified", "active", "expired", "failed"] as const;
export type OtpState = (typeof OTP_STATES)[number];
export const SMS_STATUSES = ["queued", "sent", "failed", "not_configured"] as const;
export type SmsStatus = (typeof SMS_STATUSES)[number];
export const DEVICE_TYPES = ["android", "ios", "web"] as const;
export type DeviceType = (typeof DEVICE_TYPES)[number];

export function otpStateBadge(state: string): BadgeSpec {
  switch (state) {
    case "verified":
      return { label: "Verified", tone: "success" };
    case "active":
      return { label: "Active", tone: "info" };
    case "expired":
      return { label: "Expired", tone: "light" };
    case "failed":
      return { label: "Failed", tone: "error" };
    default:
      return { label: state, tone: "light" };
  }
}

export function smsStatusBadge(status: string): BadgeSpec {
  switch (status) {
    case "sent":
      return { label: "Sent", tone: "success" };
    case "queued":
      return { label: "Queued", tone: "info" };
    case "failed":
      return { label: "Failed", tone: "error" };
    case "not_configured":
      return { label: "Not configured", tone: "warning" };
    default:
      return { label: status, tone: "light" };
  }
}

export function userStatusBadge(status: string): BadgeSpec {
  switch (status) {
    case "active":
      return { label: "Active", tone: "success" };
    case "blocked":
      return { label: "Blocked", tone: "error" };
    case "suspended":
      return { label: "Suspended", tone: "warning" };
    default:
      return { label: status, tone: "light" };
  }
}

export function presenceBadge(presence: string): BadgeSpec {
  switch (presence) {
    case "online":
      return { label: "Online", tone: "success" };
    case "busy":
      return { label: "Busy", tone: "warning" };
    default:
      return { label: "Offline", tone: "light" };
  }
}

// ---------- display ----------

/** A long id shortened for a table cell: the first `keep` characters and an ellipsis. */
export const truncateId = (id: string, keep = 10): string => (id.length > keep ? `${id.slice(0, keep)}…` : id);

/** "12s ago" under a minute, then "3m ago", "2h ago". Empty when there is no time. */
export function agoText(at: string | null | undefined, nowMs: number): string {
  if (!at) return "";
  const then = parseIst(at);
  if (Number.isNaN(then)) return "";
  const seconds = Math.max(0, Math.round((nowMs - then) / 1000));
  if (seconds < 60) return `${seconds}s ago`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  return `${Math.floor(minutes / 60)}h ago`;
}

// ---------- OTP reveal ----------

export interface RevealErrorView {
  message: string;
  /** The code was wiped, so the row must be refreshed to show it as gone. */
  purged: boolean;
}

/** What to tell the admin when showing a code fails. */
export function describeRevealError(status: number | undefined, code: string | undefined): RevealErrorView {
  if (status === 410 && code === "CODE_PURGED") return { message: "This code is no longer stored", purged: true };
  if (status === 410) return { message: "This code is no longer stored", purged: true };
  if (status === 403) return { message: "You don’t have permission to view OTP codes", purged: false };
  if (status === 404) return { message: "OTP record not found", purged: false };
  if (status === 429) return { message: "Too many requests, wait a minute", purged: false };
  return { message: "Couldn’t load the code. Please try again.", purged: false };
}

export const CODE_VISIBLE_MS = 30_000;
