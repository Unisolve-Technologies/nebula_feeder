// Pure helpers for the "Reset all data" screen (test environments only, super admin only).
// No React and no "@/" imports, so they run under plain Vitest.
import { formatRupees } from "./format";
import { ApiError } from "./http";
import { firstDetailMessage } from "./revenue";

/** The phrase that must be typed, exactly, before the reset button works. */
export const CONFIRM_PHRASE = "RESET ALL DATA";

/** Case-sensitive and no extra spaces: anything but the exact phrase keeps the button off. */
export const phraseOk = (typed: string): boolean => typed === CONFIRM_PHRASE;

export interface PreviewLike {
  allowed: boolean;
  blockedReason?: string | null;
  total: number;
  moneyInWallets: number;
}

export const PRODUCTION_TEXT = "Resetting is not available in production";
export const RESET_WARNING = "This permanently deletes the app’s data. It cannot be undone.";
export const SIGN_UP_REMINDER = "Users and hosts will have to sign up again. Files already uploaded stay in storage.";
export const REFRESH_REMINDER = "Refresh any other open screens: users, hosts, wallets, calls and revenue.";

const nf = new Intl.NumberFormat("en-IN");
export const formatCount = (n: number): string => nf.format(n);

export const moneyText = (moneyInWallets: number): string => `${formatRupees(moneyInWallets)} in wallets will disappear.`;

export const resetDoneText = (total: number): string => `Reset done. ${formatCount(total)} ${total === 1 ? "record" : "records"} deleted.`;

/** The red banner for production, which also locks the button. */
export const isProduction = (preview: Pick<PreviewLike, "blockedReason">): boolean => preview.blockedReason === "PRODUCTION";

/** Whether the reset button works, and what it says. */
export function resetButton(preview: PreviewLike, locked = false): { enabled: boolean; label: string } {
  if (locked || !preview.allowed || isProduction(preview)) return { enabled: false, label: "Reset all data" };
  if (preview.total === 0) return { enabled: false, label: "Nothing to reset" };
  return { enabled: true, label: "Reset all data" };
}

export type ResetFailure =
  /** The server refuses in production: lock the screen. */
  | { kind: "locked"; message: string }
  | { kind: "forbidden"; message: string }
  /** The typed phrase was rejected: show it under the box. */
  | { kind: "phrase"; message: string }
  | { kind: "rate"; message: string }
  /** The request got no answer, so what happened is unknown: look at the preview before saying anything. */
  | { kind: "unknown"; message: string }
  | { kind: "other"; message: string };

const UNKNOWN = "We couldn’t tell whether that worked. The numbers below are what the server shows now.";

/** Sorts a failed reset into what the screen should do about it. */
export function describeResetError(error: unknown): ResetFailure {
  if (!(error instanceof ApiError) || error.status === 0 || error.status === 408 || error.status >= 500) return { kind: "unknown", message: UNKNOWN };
  if (error.status === 403 && error.code === "RESET_DISABLED_IN_PRODUCTION") return { kind: "locked", message: "Resetting is not available in production." };
  if (error.status === 403) return { kind: "forbidden", message: "Only the super admin can reset data." };
  if (error.status === 422) return { kind: "phrase", message: firstDetailMessage(error.details) ?? `Type ${CONFIRM_PHRASE} exactly.` };
  if (error.status === 429) return { kind: "rate", message: "Too many attempts. Try again in a while." };
  return { kind: "other", message: error.message || "Couldn’t reset the data. Nothing was deleted." };
}

export const NO_RESET_ACCESS = "Only the super admin can reset data";
