import { describe, expect, test } from "vitest";
import { ApiError } from "./http";
import { LINKS, RATE_LIMITED_TEXT, accessKey, answeredText, describeDashboardError, monthLabel, todayLabel, visibleSections } from "./dashboard";

describe("which sections are drawn", () => {
  test("only those listed AND sent, in the server's order", () => {
    const sent = new Set(["calls", "users", "revenue"]);
    expect(visibleSections(["users", "hosts", "calls"], (k) => sent.has(k))).toEqual(["users", "calls"]);
  });

  test("a section the server did not send data for is never drawn", () => {
    expect(visibleSections(["revenue"], () => false)).toEqual([]);
  });

  test("unknown sections are ignored and an empty list stays empty", () => {
    expect(visibleSections(["users", "mystery"], () => true)).toEqual(["users"]);
    expect(visibleSections([], () => true)).toEqual([]);
    expect(visibleSections(undefined, () => true)).toEqual([]);
  });

  test("the display order is the server's, not ours", () => {
    expect(visibleSections(["payouts", "users"], () => true)).toEqual(["payouts", "users"]);
  });
});

describe("answered percentage", () => {
  test("rounded, and a dash when there were no calls", () => {
    expect(answeredText(3, 4)).toBe("75% answered");
    expect(answeredText(1, 3)).toBe("33% answered");
    expect(answeredText(0, 5)).toBe("0% answered");
    expect(answeredText(0, 0)).toBe("—");
  });
});

describe("labels", () => {
  test("today and month in words", () => {
    expect(todayLabel("2026-11-15")).toBe("Today, 15 Nov");
    expect(todayLabel("2026-03-01")).toBe("Today, 1 Mar");
    expect(monthLabel("2026-11-01")).toBe("November 2026");
    expect(monthLabel("2026-01-01")).toBe("January 2026");
    expect(todayLabel("")).toBe("Today");
  });
});

describe("links and errors", () => {
  test("host counts link to the directory filtered by state", () => {
    expect(LINKS.directory("online")).toBe("/host-directory?presence=online");
    expect(LINKS.directory("busy")).toBe("/host-directory?presence=busy");
  });

  test("a 429 has its own wording", () => {
    expect(describeDashboardError(new ApiError(429, "x"))).toBe(RATE_LIMITED_TEXT);
    expect(describeDashboardError(new ApiError(0, "Cannot reach the server"))).toBe("Couldn’t load the dashboard.");
  });
});

describe("access key", () => {
  test("changes with access, not with order", () => {
    expect(accessKey("admin", ["b", "a"], ["x.view", "y.view"])).toBe(accessKey("admin", ["a", "b"], ["y.view", "x.view"]));
    expect(accessKey("admin", ["a"], ["x.view"])).not.toBe(accessKey("admin", ["a"], ["x.view", "y.view"]));
    expect(accessKey("admin", [], [])).not.toBe(accessKey("staff", [], []));
  });
});
