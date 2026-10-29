import { describe, expect, test } from "vitest";
import {
  daysInclusive,
  effectiveGroupBy,
  filenameFromDisposition,
  isIsoDate,
  periodLabel,
  planShares,
  rangeForPreset,
  rangeServerMessage,
  resolveRange,
  sumTrendItems,
  validateRange,
} from "./revenue";
import { shiftDate } from "./ist";

describe("date presets (Indian calendar days)", () => {
  const today = "2026-11-18";
  test("each preset covers the right days", () => {
    expect(rangeForPreset("today", today)).toEqual({ from: "2026-11-18", to: "2026-11-18" });
    expect(rangeForPreset("yesterday", today)).toEqual({ from: "2026-11-17", to: "2026-11-17" });
    expect(rangeForPreset("last7", today)).toEqual({ from: "2026-11-12", to: "2026-11-18" });
    expect(rangeForPreset("last30", today)).toEqual({ from: "2026-10-20", to: "2026-11-18" });
    expect(rangeForPreset("thisMonth", today)).toEqual({ from: "2026-11-01", to: "2026-11-18" });
    expect(rangeForPreset("lastMonth", today)).toEqual({ from: "2026-10-01", to: "2026-10-31" });
  });

  test("last month crosses a year end", () => {
    expect(rangeForPreset("lastMonth", "2027-01-05")).toEqual({ from: "2026-12-01", to: "2026-12-31" });
  });

  test("last 30 days is exactly 30 days, both ends counted", () => {
    const r = rangeForPreset("last30", today);
    expect(daysInclusive(r.from, r.to)).toBe(30);
  });

  test("the URL decides the range; junk falls back to last 30 days", () => {
    expect(resolveRange(null, null, null, today)).toMatchObject({ preset: "last30", to: today });
    expect(resolveRange("last7", null, null, today).from).toBe("2026-11-12");
    expect(resolveRange("custom", "2026-01-01", "2026-01-31", today)).toEqual({ preset: "custom", from: "2026-01-01", to: "2026-01-31" });
    expect(resolveRange("custom", "nope", "2026-01-31", today).preset).toBe("last30");
  });

  test("dates must be real", () => {
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("2026-02-28")).toBe(true);
    expect(isIsoDate("28-02-2026")).toBe(false);
  });
});

describe("range limits", () => {
  test("rejects backwards and over-long ranges", () => {
    expect(validateRange("2026-11-10", "2026-11-01")).toContain("cannot be before");
    expect(validateRange("2020-01-01", "2026-01-01")).toContain("1830");
    expect(validateRange("2026-01-01", "2026-01-31")).toBeNull();
  });

  test("1,830 days is allowed, 1,831 is not", () => {
    expect(validateRange("2021-01-01", shiftDate("2021-01-01", 1829))).toBeNull();
    expect(validateRange("2021-01-01", shiftDate("2021-01-01", 1830))).not.toBeNull();
  });

  test("a by-day series longer than 366 days switches to weeks", () => {
    expect(effectiveGroupBy("day", "2026-01-01", "2027-01-01")).toEqual({ groupBy: "day", switched: false }); // 366 days
    expect(effectiveGroupBy("day", "2026-01-01", "2027-01-02")).toEqual({ groupBy: "week", switched: true }); // 367 days
    expect(effectiveGroupBy("month", "2020-01-01", "2026-01-01")).toEqual({ groupBy: "month", switched: false });
  });

  test("a 400 shows its own message and a 422 the field message", () => {
    expect(rangeServerMessage(400, "Range too long", undefined)).toBe("Range too long");
    expect(rangeServerMessage(422, "x", [{ message: "from must be a date" }])).toBe("from must be a date");
    expect(rangeServerMessage(500, "x", undefined)).toBeNull();
  });
});

describe("labels and totals", () => {
  test("period labels", () => {
    expect(periodLabel("2026-11-02", "2026-11-02")).toBe("Nov 2");
    expect(periodLabel("2026-11-02", "2026-11-08")).toBe("Nov 2–8");
    expect(periodLabel("2026-10-28", "2026-11-03")).toBe("Oct 28–Nov 3");
  });

  test("the footer sums each column on its own, in whole paise", () => {
    const item = (cash: number, platform: number, calls: number) => ({
      from: "2026-11-01",
      to: "2026-11-01",
      includesToday: false,
      cashIn: { amount: cash },
      bonusesGiven: { total: 0.1 },
      calls: { calls, minutes: 0, charged: 0, hostShare: 0.2, platformEarnings: platform },
      hostPayouts: { net: 0 },
    });
    const sums = sumTrendItems([item(0.1, 0.1, 2), item(0.2, 0.2, 3)]);
    expect(sums.cashIn).toBe(0.3);
    expect(sums.platformEarnings).toBe(0.3);
    expect(sums.bonuses).toBe(0.2);
    expect(sums.hostShare).toBe(0.4);
    expect(sums.calls).toBe(5);
    expect(sumTrendItems([]).cashIn).toBe(0);
  });

  test("plan shares add up to 100 and tolerate a zero total", () => {
    const shares = planShares([{ cashIn: 300 }, { cashIn: 100 }]);
    expect(shares).toEqual([75, 25]);
    expect(planShares([{ cashIn: 0 }])).toEqual([0]);
    expect(planShares([])).toEqual([]);
  });
});

describe("csv file name", () => {
  const fallback = "revenue.csv";
  test("reads a quoted name", () => {
    expect(filenameFromDisposition('attachment; filename="revenue-daily-day-2026-11-01_2026-11-30.csv"', fallback)).toBe(
      "revenue-daily-day-2026-11-01_2026-11-30.csv",
    );
  });
  test("reads an unquoted name and the encoded form", () => {
    expect(filenameFromDisposition("attachment; filename=revenue-plans.csv", fallback)).toBe("revenue-plans.csv");
    expect(filenameFromDisposition("attachment; filename*=UTF-8''revenue%20plans.csv", fallback)).toBe("revenue plans.csv");
  });
  test("drops any path and falls back when missing", () => {
    expect(filenameFromDisposition('attachment; filename="../../evil.csv"', fallback)).toBe("evil.csv");
    expect(filenameFromDisposition(null, fallback)).toBe(fallback);
    expect(filenameFromDisposition("attachment", fallback)).toBe(fallback);
  });
});
