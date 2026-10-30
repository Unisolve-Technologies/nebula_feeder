import { describe, expect, test } from "vitest";
import { ApiError } from "./http";
import {
  appConfirmText,
  buildBody,
  describeSaveError,
  initialValues,
  isSwitchedOn,
  primaryAction,
  startsLater,
  statusView,
  validateForm,
  windowText,
  type FormValues,
  type SwitchItem,
} from "./maintenance";

const NOW = "2026-11-05T12:00";

const item = (over: Partial<SwitchItem> = {}): SwitchItem => ({
  scope: "app",
  enabled: false,
  status: "off",
  title: "We’ll be back soon",
  message: "The app is closed for a short while.",
  startsAt: null,
  endsAt: null,
  updatedAt: null,
  updatedBy: null,
  ...over,
});

const values = (over: Partial<FormValues> = {}): FormValues => ({ enabled: true, title: "", message: "", startsAt: "", endsAt: "", ...over });

describe("status", () => {
  test("badge wording and tone", () => {
    expect(statusView("active")).toEqual({ label: "Under maintenance", tone: "error" });
    expect(statusView("scheduled")).toEqual({ label: "Scheduled", tone: "info" });
    expect(statusView("ended").tone).toBe("warning");
    expect(statusView("off")).toEqual({ label: "Live", tone: "light" });
  });

  test("which buttons a card offers", () => {
    expect(primaryAction("off")).toBe("start");
    expect(primaryAction("ended")).toBe("start");
    expect(primaryAction("active")).toBe("edit");
    expect(primaryAction("scheduled")).toBe("edit");
    expect(isSwitchedOn("off")).toBe(false);
    expect(isSwitchedOn("ended")).toBe(true);
  });

  test("the window leaves a missing side blank", () => {
    expect(windowText(null, null)).toBeNull();
    expect(windowText("2026-11-05T18:00:00+05:30", null)).toBe("From 05 Nov 2026, 6:00 PM IST to —");
    expect(windowText(null, "2026-11-05T20:00:00+05:30")).toBe("From — to 05 Nov 2026, 8:00 PM IST");
  });
});

describe("what is sent", () => {
  test("only what changed goes, plus enabled", () => {
    const initial = initialValues(item({ updatedAt: "2026-11-01T10:00:00+05:30", title: "Old", message: "Old message here" }), "start");
    expect(initial).toMatchObject({ enabled: true, title: "Old", message: "Old message here" });
    expect(buildBody(initial, initial)).toEqual({ enabled: true });
    expect(buildBody(initial, { ...initial, title: "New title" })).toEqual({ enabled: true, title: "New title" });
  });

  test("built-in text is not pre-filled, and an empty box sends nothing", () => {
    const initial = initialValues(item(), "start");
    expect(initial.title).toBe("");
    expect(initial.message).toBe("");
    expect(buildBody(initial, initial)).toEqual({ enabled: true });
  });

  test("a time goes when changed and as null when cleared", () => {
    const initial = initialValues(item({ enabled: true, status: "scheduled", startsAt: "2026-11-06T09:00:00+05:30", endsAt: "2026-11-06T11:00:00+05:30", updatedAt: "2026-11-01T10:00:00+05:30" }), "edit");
    expect(initial.startsAt).toBe("2026-11-06T09:00");
    expect(buildBody(initial, { ...initial, endsAt: "" })).toEqual({ enabled: true, endsAt: null });
    expect(buildBody(initial, { ...initial, startsAt: "2026-11-06T10:00" })).toEqual({ enabled: true, startsAt: "2026-11-06T10:00" });
  });

  test("switching off sends just enabled false", () => {
    const initial = initialValues(item({ enabled: true, status: "active" }), "edit");
    expect(buildBody(initial, { ...initial, enabled: false })).toEqual({ enabled: false });
  });
});

describe("checks before sending", () => {
  test("lengths", () => {
    expect(validateForm(values({ title: "x".repeat(81) }), NOW).title).toBeDefined();
    expect(validateForm(values({ message: "ab" }), NOW).message).toBeDefined();
    expect(validateForm(values({ message: "x".repeat(501) }), NOW).message).toBeDefined();
    expect(validateForm(values({ title: "Back soon", message: "We are updating." }), NOW)).toEqual({});
  });

  test("the end must be after the start", () => {
    expect(validateForm(values({ startsAt: "2026-11-06T10:00", endsAt: "2026-11-06T09:00" }), NOW).endsAt).toContain("after the start");
    expect(validateForm(values({ startsAt: "2026-11-06T10:00", endsAt: "2026-11-06T11:00" }), NOW)).toEqual({});
  });

  test("switching on needs an end in the future; switching off does not", () => {
    expect(validateForm(values({ endsAt: "2026-11-05T11:00" }), NOW).endsAt).toContain("future");
    expect(validateForm(values({ endsAt: "2026-11-05T13:00" }), NOW)).toEqual({});
    expect(validateForm(values({ enabled: false, endsAt: "2026-11-05T11:00" }), NOW)).toEqual({});
  });

  test("a start later than now", () => {
    expect(startsLater("2026-11-06T10:00", NOW)).toBe(true);
    expect(startsLater("", NOW)).toBe(false);
    expect(startsLater("2026-11-05T11:00", NOW)).toBe(false);
  });
});

describe("app confirmation", () => {
  test("only the app, only when switching on", () => {
    expect(appConfirmText("payments", values(), NOW)).toBeNull();
    expect(appConfirmText("app", values({ enabled: false }), NOW)).toBeNull();
    expect(appConfirmText("app", values(), NOW)).toContain("stop all users from using the app (calls already in progress can still be ended)");
  });

  test("a future start gets the softer wording", () => {
    const text = appConfirmText("app", values({ startsAt: "2026-11-06T09:00" }), NOW);
    expect(text).toContain("from 06 Nov 2026, 9:00 AM IST");
  });
});

describe("server errors", () => {
  test("a 400 shows under the end time", () => {
    expect(describeSaveError(new ApiError(400, "The end time has already passed", { code: "BAD_REQUEST" }))).toEqual({ endsAt: "The end time has already passed" });
  });

  test("a 422 shows under its field", () => {
    const view = describeSaveError(new ApiError(422, "x", { details: [{ path: "body.title", message: "Too long" }] }));
    expect(view).toEqual({ title: "Too long" });
  });

  test("a 422 with no field falls back to one line", () => {
    expect(describeSaveError(new ApiError(422, "x", { details: [{ message: "Bad value" }] })).general).toBe("Bad value");
  });

  test("403, 429 and unknown failures", () => {
    expect(describeSaveError(new ApiError(403, "no")).general).toBe("You don’t have permission to change maintenance");
    expect(describeSaveError(new ApiError(429, "slow")).general).toBe("Too many changes, wait a minute");
    expect(describeSaveError(new TypeError("x")).general).toContain("Couldn’t save");
  });
});
