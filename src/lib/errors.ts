import { ApiError } from "./http";

export interface ErrorView {
  /** Machine code from the API envelope, e.g. NICKNAME_TAKEN. Branch on this, not on the text. */
  code?: string;
  /** Text to show the admin. */
  message: string;
  /** Per-field messages from VALIDATION_ERROR details, keyed by dotted path. */
  fields: Record<string, string>;
  forbidden: boolean;
  rateLimited: boolean;
}

/** One place that turns any failure into something a screen can show. */
export function describeError(error: unknown, fallback = "Something went wrong."): ErrorView {
  const view: ErrorView = { message: fallback, fields: {}, forbidden: false, rateLimited: false };
  if (!(error instanceof ApiError)) return view;

  view.code = error.code;
  switch (error.code) {
    case "NETWORK_ERROR":
      view.message = "Cannot reach the server. Check your connection.";
      break;
    case "RATE_LIMITED":
      view.rateLimited = true;
      view.message = error.retryAfter
        ? `Too many requests. Try again in ${error.retryAfter} seconds.`
        : "Too many requests. Try again in a moment.";
      break;
    case "FORBIDDEN":
    case "ACCOUNT_BLOCKED":
      view.forbidden = true;
      view.message = "You do not have access to do this.";
      break;
    case "VALIDATION_ERROR":
      if (Array.isArray(error.details)) {
        for (const d of error.details as { path?: unknown; message?: string }[]) {
          const key = Array.isArray(d.path) ? d.path.join(".") : String(d.path ?? "");
          if (key && d.message) view.fields[key] ??= d.message;
        }
      }
      view.message = Object.keys(view.fields).length
        ? "Please fix the highlighted fields."
        : error.message;
      break;
    default:
      view.message = error.message || fallback;
  }
  return view;
}

/** True for the "someone else already changed this" family of conflicts. */
export const isStateConflict = (error: unknown) =>
  error instanceof ApiError &&
  (error.code === "INVALID_STATE_TRANSITION" || error.code === "INVALID_STATE");
