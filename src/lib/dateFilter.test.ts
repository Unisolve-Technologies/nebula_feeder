import { describe, expect, test } from "vitest";
import { completeRange, dateToDay, dayToDate, presetOf, presetRange, rangeText } from "./dateFilter";

const today = "2026-11-18";

describe("date filter presets", () => {
  test("each preset covers the right days", () => {
    expect(presetRange("all", today)).toEqual({});
    expect(presetRange("custom", today)).toEqual({});
    expect(presetRange("today", today)).toEqual({ from: "2026-11-18", to: "2026-11-18" });
    expect(presetRange("yesterday", today)).toEqual({ from: "2026-11-17", to: "2026-11-17" });
    expect(presetRange("last7", today)).toEqual({ from: "2026-11-12", to: "2026-11-18" });
  });

  test("the preset is worked out from the dates in the URL", () => {
    expect(presetOf(undefined, undefined, today)).toBe("all");
    expect(presetOf("2026-11-18", "2026-11-18", today)).toBe("today");
    expect(presetOf("2026-11-17", "2026-11-17", today)).toBe("yesterday");
    expect(presetOf("2026-11-12", "2026-11-18", today)).toBe("last7");
    expect(presetOf("2026-11-01", "2026-11-05", today)).toBe("custom");
    expect(presetOf("2026-11-01", undefined, today)).toBe("custom");
  });
});

describe("calendar days", () => {
  test("a day survives the round trip through a Date", () => {
    for (const day of ["2026-01-01", "2026-03-29", "2026-10-25", "2026-12-31"]) {
      expect(dateToDay(dayToDate(day))).toBe(day);
    }
  });

  test("a range is ready once the start is picked, and is put in order", () => {
    expect(completeRange(undefined)).toBeNull();
    expect(completeRange({})).toBeNull();
    expect(completeRange({ from: new Date(2026, 10, 3) })).toEqual({ from: "2026-11-03", to: "2026-11-03" });
    expect(completeRange({ from: new Date(2026, 10, 9), to: new Date(2026, 10, 3) })).toEqual({ from: "2026-11-03", to: "2026-11-09" });
  });

  test("range text", () => {
    expect(rangeText("2026-11-03", "2026-11-09")).toBe("3 Nov 2026 – 9 Nov 2026");
    expect(rangeText("2026-11-03", "2026-11-03")).toBe("3 Nov 2026");
    expect(rangeText("2026-11-03", undefined)).toBe("From 3 Nov 2026");
    expect(rangeText(undefined, undefined)).toBe("");
  });
});
