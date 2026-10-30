// Pure helpers for the admin Maintenance screen. No React and no "@/" imports, so they run under
// plain Vitest. Times are Indian time; the date-time picker value is "YYYY-MM-DDTHH:mm".
import { ApiError } from "./http";
import { formatIstDateTime, isEndAfterStart, isValidInputValue, nowInputValue, toInputValue } from "./ist";
import { firstDetailMessage } from "./revenue";

export const SCOPES = ["app", "calls", "payments"] as const;
export type Scope = (typeof SCOPES)[number];
export type MaintenanceStatus = "active" | "scheduled" | "ended" | "off";

export const SCOPE_INFO: Record<Scope, { name: string; description: string }> = {
  app: { name: "App", description: "The whole app" },
  payments: { name: "Payments", description: "Recharge orders" },
  calls: { name: "Calls", description: "Call maintenance" },
};

export const CALLS_NOTICE = "Calls maintenance is recorded and shown to the app, but does not block calls yet.";

export const TITLE_MAX = 80;
export const MESSAGE_MIN = 3;
export const MESSAGE_MAX = 500;

export const parseScope = (v: string | null): Scope | undefined => SCOPES.find((s) => s === v);

// ---------- status ----------

export interface StatusView {
  label: string;
  tone: "error" | "info" | "warning" | "light";
}

export function statusView(status: MaintenanceStatus): StatusView {
  switch (status) {
    case "active":
      return { label: "Under maintenance", tone: "error" };
    case "scheduled":
      return { label: "Scheduled", tone: "info" };
    case "ended":
      return { label: "Window ended, still switched on", tone: "warning" };
    default:
      return { label: "Live", tone: "light" };
  }
}

/** The switch is on in the database: active, scheduled or ended. */
export const isSwitchedOn = (status: MaintenanceStatus): boolean => status !== "off";

/** The primary button: edit a running or scheduled switch, otherwise start a new one. */
export const primaryAction = (status: MaintenanceStatus): "edit" | "start" =>
  status === "active" || status === "scheduled" ? "edit" : "start";

/** "From 05 Nov 2026, 6:00 PM IST to —". Null when there is no window at all. A missing side is left as a dash. */
export function windowText(startsAt: string | null, endsAt: string | null): string | null {
  if (!startsAt && !endsAt) return null;
  const side = (v: string | null) => (v ? formatIstDateTime(v) : "—");
  return `From ${side(startsAt)} to ${side(endsAt)}`;
}

// ---------- the edit form ----------

export interface SwitchItem {
  scope: Scope;
  enabled: boolean;
  status: MaintenanceStatus;
  title: string;
  message: string;
  startsAt: string | null;
  endsAt: string | null;
  updatedAt: string | null;
  updatedBy: string | null;
}

export interface FormValues {
  enabled: boolean;
  title: string;
  message: string;
  /** Picker values, "YYYY-MM-DDTHH:mm" or "". */
  startsAt: string;
  endsAt: string;
}

export interface UpdateBody {
  enabled: boolean;
  title?: string;
  message?: string;
  startsAt?: string | null;
  endsAt?: string | null;
}

/** What the form shows first. A text is pre-filled only when a custom one was saved; otherwise the placeholder shows the built-in one. */
export function initialValues(item: SwitchItem, action: "edit" | "start"): FormValues {
  const custom = item.updatedAt !== null;
  return {
    enabled: action === "start" ? true : item.enabled,
    title: custom ? item.title : "",
    message: custom ? item.message : "",
    startsAt: toInputValue(item.startsAt),
    endsAt: toInputValue(item.endsAt),
  };
}

/**
 * The request body. `enabled` always goes. Texts and times go only when the admin changed them,
 * because leaving a field out keeps what is stored; a time that was cleared goes as null.
 */
export function buildBody(initial: FormValues, current: FormValues): UpdateBody {
  const body: UpdateBody = { enabled: current.enabled };
  const title = current.title.trim();
  const message = current.message.trim();
  if (title !== "" && title !== initial.title.trim()) body.title = title;
  if (message !== "" && message !== initial.message.trim()) body.message = message;
  if (current.startsAt !== initial.startsAt) body.startsAt = current.startsAt === "" ? null : current.startsAt;
  if (current.endsAt !== initial.endsAt) body.endsAt = current.endsAt === "" ? null : current.endsAt;
  return body;
}

export interface FormErrors {
  title?: string;
  message?: string;
  startsAt?: string;
  endsAt?: string;
}

/** Checks done before sending. `nowPicker` is the Indian time now in picker format (injectable for tests). */
export function validateForm(values: FormValues, nowPicker: string = nowInputValue()): FormErrors {
  const errors: FormErrors = {};
  const title = values.title.trim();
  const message = values.message.trim();
  if (title !== "" && title.length > TITLE_MAX) errors.title = `Use 1 to ${TITLE_MAX} characters.`;
  if (message !== "" && (message.length < MESSAGE_MIN || message.length > MESSAGE_MAX)) {
    errors.message = `Use ${MESSAGE_MIN} to ${MESSAGE_MAX} characters.`;
  }
  if (values.startsAt && !isValidInputValue(values.startsAt)) errors.startsAt = "Choose a valid date and time.";
  if (values.endsAt && !isValidInputValue(values.endsAt)) errors.endsAt = "Choose a valid date and time.";
  if (!errors.startsAt && !errors.endsAt) {
    if (values.startsAt && values.endsAt && !isEndAfterStart(values.startsAt, values.endsAt)) {
      errors.endsAt = "The end must be after the start.";
    } else if (values.enabled && values.endsAt && values.endsAt <= nowPicker) {
      errors.endsAt = "The end time must be in the future.";
    }
  }
  return errors;
}

/** True when the start is later than now, so nothing is blocked yet. */
export const startsLater = (startsAt: string, nowPicker: string = nowInputValue()): boolean => startsAt !== "" && startsAt > nowPicker;

/** The extra confirmation for switching the whole app off for users; null for every other save. */
export function appConfirmText(scope: Scope, values: FormValues, nowPicker: string = nowInputValue()): string | null {
  if (scope !== "app" || !values.enabled) return null;
  if (startsLater(values.startsAt, nowPicker)) {
    return `This will stop all users from using the app from ${formatIstDateTime(values.startsAt)} (calls already in progress can still be ended). Continue?`;
  }
  return "This will stop all users from using the app (calls already in progress can still be ended). Continue?";
}

// ---------- server errors ----------

export interface SaveErrorView extends FormErrors {
  general?: string;
}

const FIELDS = ["title", "message", "startsAt", "endsAt"] as const;

/** Puts a failed save in the right place: a 400 under the end time, a 422 under its field, the rest as one line. */
export function describeSaveError(error: unknown): SaveErrorView {
  if (!(error instanceof ApiError)) return { general: "Couldn’t save. Please try again." };
  if (error.status === 400) return { endsAt: error.message || "That window is not allowed." };
  if (error.status === 422) {
    const details = Array.isArray(error.details) ? (error.details as { path?: unknown; message?: unknown }[]) : [];
    const view: SaveErrorView = {};
    for (const d of details) {
      const path = typeof d.path === "string" ? d.path.split(".").pop() : undefined;
      const field = FIELDS.find((f) => f === path);
      if (field && typeof d.message === "string") view[field] ??= d.message;
    }
    if (Object.keys(view).length === 0) view.general = firstDetailMessage(error.details) ?? (error.message || "One of the fields is not valid.");
    return view;
  }
  if (error.status === 403) return { general: "You don’t have permission to change maintenance" };
  if (error.status === 429) return { general: "Too many changes, wait a minute" };
  return { general: error.message || "Couldn’t save. Please try again." };
}

export const SAVED_TEXT = "Maintenance updated. It can take up to about 5 seconds to reach all servers.";
export const NO_MAINTENANCE_ACCESS = "You don’t have access to maintenance";
