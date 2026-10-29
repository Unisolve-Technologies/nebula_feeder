import { describe, expect, test } from "vitest";
import { ApiError } from "./http";
import {
  blockedMessage,
  describeAdjustmentError,
  dayStanding,
  describePayError,
  describeReverseError,
  exceedsBalance,
  isDefinitiveFailure,
  isValidReverseReason,
  lastWeekMonToSun,
  newIdempotencyKey,
  nonZeroBuckets,
  parseAdjustmentAmount,
  previewRange,
  sumDayRows,
  sumRupees,
  validateDayRange,
  validatePayoutTo,
  validateReason,
  yesterdayIst,
} from "./payouts";

describe("money", () => {
  test("sums in whole paise, so floats do not drift", () => {
    expect(0.1 + 0.2).not.toBe(0.3);
    expect(sumRupees([0.1, 0.2])).toBe(0.3);
    expect(sumRupees([1234.5, 0.05, 99.95])).toBe(1334.5);
    expect(sumRupees([])).toBe(0);
  });

  test("adjustment amounts", () => {
    expect(parseAdjustmentAmount("250").value).toBe(250);
    expect(parseAdjustmentAmount(" 250.50 ").value).toBe(250.5);
    expect(parseAdjustmentAmount("10000000").value).toBe(10_000_000);
    for (const bad of ["", "0", "0.00", "-5", "1.234", "abc", "10000000.01", "1e3"]) {
      expect(parseAdjustmentAmount(bad).value).toBeNull();
      expect(parseAdjustmentAmount(bad).error).toBeTruthy();
    }
  });

  test("a debit above the balance is flagged, exactly equal is allowed", () => {
    expect(exceedsBalance(100.01, 100)).toBe(true);
    expect(exceedsBalance(100, 100)).toBe(false);
    expect(exceedsBalance(0.3, 0.1 + 0.2)).toBe(false);
  });

  test("reason must be 3 to 200 characters", () => {
    expect(validateReason("ab")).not.toBeNull();
    expect(validateReason("   ab  ")).not.toBeNull();
    expect(validateReason("abc")).toBeNull();
    expect(validateReason("x".repeat(200))).toBeNull();
    expect(validateReason("x".repeat(201))).not.toBeNull();
  });
});

describe("Indian calendar days", () => {
  // 23:30 UTC on 4 Nov is already 5 Nov in India.
  const now = Date.parse("2026-11-04T23:30:00Z");

  test("yesterday is the Indian yesterday", () => {
    expect(yesterdayIst(now)).toBe("2026-11-04");
  });

  test("'to' may be yesterday but never today or later", () => {
    expect(validatePayoutTo("2026-11-04", now)).toBeNull();
    expect(validatePayoutTo("2026-11-03", now)).toBeNull();
    expect(validatePayoutTo("2026-11-05", now)).not.toBeNull();
    expect(validatePayoutTo(undefined, now)).toBeNull();
  });

  test("last week is the last completed Monday to Sunday", () => {
    // Thursday 5 Nov 2026 -> the week of Mon 26 Oct to Sun 1 Nov.
    expect(lastWeekMonToSun(Date.parse("2026-11-05T06:00:00Z"))).toEqual({ from: "2026-10-26", to: "2026-11-01" });
    // On a Monday, the week that just ended yesterday (Sunday).
    expect(lastWeekMonToSun(Date.parse("2026-11-02T06:00:00Z"))).toEqual({ from: "2026-10-26", to: "2026-11-01" });
    // On a Sunday, the week before the current one.
    expect(lastWeekMonToSun(Date.parse("2026-11-01T06:00:00Z"))).toEqual({ from: "2026-10-19", to: "2026-10-25" });
    // Year boundary.
    expect(lastWeekMonToSun(Date.parse("2027-01-06T06:00:00Z"))).toEqual({ from: "2026-12-28", to: "2027-01-03" });
  });

  test("the range must not run backwards", () => {
    expect(validateDayRange("2026-11-05", "2026-11-04")).not.toBeNull();
    expect(validateDayRange("2026-11-05", "2026-11-05")).toBeNull();
    expect(validateDayRange(undefined, "2026-11-05")).toBeNull();
  });
});

describe("preview", () => {
  test("the paid range is the first and last previewed day, whatever the order", () => {
    expect(previewRange([{ date: "2026-10-28" }, { date: "2026-10-26" }, { date: "2026-10-27" }])).toEqual({
      from: "2026-10-26",
      to: "2026-10-28",
    });
    expect(previewRange([])).toBeNull();
  });

  test("blocked reasons have their messages", () => {
    expect(blockedMessage(null)).toBeNull();
    expect(blockedMessage("HOST_SUSPENDED")).toBe("This host is suspended and cannot be paid.");
    expect(blockedMessage("NOTHING_TO_PAY")).toBe("No unpaid days in this range.");
    expect(blockedMessage("NOT_POSITIVE")).toBe("Debits cover the earnings in this range. Choose a wider range.");
  });

  test("all-zero buckets are hidden", () => {
    const zero = { minutes: 0, amount: 0, calls: 0 };
    const day = {
      dayAudio: { minutes: 12, amount: 60, calls: 3 },
      dayVideo: zero,
      nightAudio: zero,
      nightVideo: { minutes: 5, amount: 40, calls: 1 },
    };
    expect(nonZeroBuckets(day).map((b) => b.label)).toEqual(["Day audio", "Night video"]);
    expect(nonZeroBuckets({ dayAudio: zero, dayVideo: zero, nightAudio: zero, nightVideo: zero })).toEqual([]);
  });
});

describe("error messages", () => {
  test("pay errors", () => {
    expect(describePayError("HOST_SUSPENDED", "x")).toBe("This host is suspended and cannot be paid.");
    expect(describePayError("NOTHING_TO_PAY", "x")).toBe("These days were already paid. Refreshing.");
    expect(describePayError("NOT_POSITIVE", "x")).toBe("Debits cover the earnings in this range.");
    expect(describePayError("BALANCE_MISMATCH", "x")).toContain("Contact a developer");
    expect(describePayError("BAD_REQUEST", "Range is invalid")).toBe("Range is invalid");
  });

  test("a reused idempotency key shows the generic error, never its own text", () => {
    expect(describePayError("IDEMPOTENCY_KEY_REUSED", "key reused")).toBe("Something went wrong. Please try again.");
    expect(describeAdjustmentError("IDEMPOTENCY_KEY_REUSED", "key reused", undefined)).toBe(
      "Something went wrong. Please try again.",
    );
  });

  test("insufficient balance quotes the server's balance", () => {
    expect(describeAdjustmentError("INSUFFICIENT_HOST_BALANCE", "x", { balance: 1234.5 })).toBe(
      "The host only has ₹1,234.50. A debit can never take the balance below zero.",
    );
    expect(describeAdjustmentError("INSUFFICIENT_HOST_BALANCE", "x", undefined)).toContain("below zero");
  });
});

test("idempotency keys are unique UUIDs", () => {
  const a = newIdempotencyKey();
  const b = newIdempotencyKey();
  expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  expect(a).not.toBe(b);
});

describe("idempotency key rotation", () => {
  test("a definite rejection (4xx) may retry under a new key", () => {
    expect(isDefinitiveFailure(new ApiError(409, "x", { code: "INSUFFICIENT_HOST_BALANCE" }))).toBe(true);
    expect(isDefinitiveFailure(new ApiError(422, "x"))).toBe(true);
    expect(isDefinitiveFailure(new ApiError(400, "x"))).toBe(true);
  });

  test("an unknown outcome keeps the same key", () => {
    expect(isDefinitiveFailure(new ApiError(0, "x", { code: "NETWORK_ERROR" }))).toBe(false);
    expect(isDefinitiveFailure(new ApiError(500, "x"))).toBe(false);
    expect(isDefinitiveFailure(new ApiError(503, "x"))).toBe(false);
    expect(isDefinitiveFailure(new Error("boom"))).toBe(false);
  });
});

describe("reversing a payout", () => {
  test("the reason is trimmed and must be 3 to 200 characters", () => {
    expect(isValidReverseReason("  ab ")).toBe(false);
    expect(isValidReverseReason(" abc ")).toBe(true);
    expect(isValidReverseReason("x".repeat(200))).toBe(true);
    expect(isValidReverseReason("x".repeat(201))).toBe(false);
  });

  test("each failure maps to the right place on screen", () => {
    expect(describeReverseError(422, "VALIDATION_ERROR", "reason too short").field).toBe("reason too short");
    expect(describeReverseError(409, "PAYOUT_ALREADY_REVERSED", "").general).toBe("This payout was already reversed.");
    expect(describeReverseError(409, "IDEMPOTENCY_KEY_REUSED", "").general).toContain("try again");
    expect(describeReverseError(404, "NOT_FOUND", "").general).toBe("Payout not found.");
    expect(describeReverseError(500, undefined, "").general).toBe("Something went wrong. Please try again.");
  });

  test("a 409 is a definite rejection, so the key rotates; a network error keeps it", () => {
    expect(isDefinitiveFailure(new ApiError(409, "x", { code: "PAYOUT_ALREADY_REVERSED" }))).toBe(true);
    expect(isDefinitiveFailure(new TypeError("Failed to fetch"))).toBe(false);
  });

  test("a day shows where it stands now", () => {
    expect(dayStanding({ isPaid: false, payoutId: null }, "p1")).toEqual({ kind: "unpaid", payoutId: null });
    expect(dayStanding({ isPaid: true, payoutId: "p2" }, "p1")).toEqual({ kind: "paid-again", payoutId: "p2" });
    expect(dayStanding({ isPaid: true, payoutId: "p1" }, "p1").kind).toBe("paid");
  });

  test("the pay error shows the balance and payable from the server", () => {
    const text = describePayError("BALANCE_MISMATCH", "", { balance: 100, payable: 250.5 });
    expect(text).toContain("₹100.00");
    expect(text).toContain("₹250.50");
  });

  test("the footer adds rupees in whole paise", () => {
    const bucket = (amount: number) => ({ minutes: 1, amount, calls: 1 });
    const day = (amount: number) => ({
      dayAudio: bucket(amount),
      dayVideo: bucket(0),
      nightAudio: bucket(0),
      nightVideo: bucket(0),
      totalMinutes: 1,
      totalCalls: 1,
      totalAmount: amount,
      manualCredit: 0,
      manualDebit: 0,
      payable: amount,
    });
    const sum = sumDayRows([day(0.1), day(0.2)]);
    expect(sum.totalAmount).toBe(0.3);
    expect(sum.dayAudio).toEqual({ minutes: 2, amount: 0.3, calls: 2 });
    expect(sumDayRows([]).payable).toBe(0);
  });
});
