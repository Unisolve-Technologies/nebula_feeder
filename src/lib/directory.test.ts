import { describe, expect, test } from "vitest";
import { ApiError } from "./http";
import {
  agoText,
  describeRevealError,
  filterErrorMessage,
  oneOf,
  otpStateBadge,
  parseBool,
  phoneQuery,
  presenceBadge,
  sanitizePhoneInput,
  smsStatusBadge,
  truncateId,
  userQuery,
  userStatusBadge,
  validateDays,
} from "./directory";

describe("search boxes", () => {
  test("phone search keeps digits and a leading plus only", () => {
    expect(sanitizePhoneInput(" +91 98-76ab ")).toBe("+919876");
    expect(sanitizePhoneInput("9+8")).toBe("98");
  });

  test("phone search fires at 3 digits and stops at 15", () => {
    expect(phoneQuery("98")).toBeUndefined();
    expect(phoneQuery("987")).toBe("987");
    expect(phoneQuery("+91 9876")).toBe("+919876");
    expect(phoneQuery("1234567890123456")).toBeUndefined();
  });

  test("user search needs 2 characters", () => {
    expect(userQuery(" a ")).toBeUndefined();
    expect(userQuery(" ab ")).toBe("ab");
  });
});

describe("url params and dates", () => {
  test("unknown values mean no filter", () => {
    expect(oneOf("ios", ["android", "ios", "web"] as const)).toBe("ios");
    expect(oneOf("tv", ["android", "ios", "web"] as const)).toBeUndefined();
    expect(parseBool("true")).toBe(true);
    expect(parseBool("false")).toBe(false);
    expect(parseBool("yes")).toBeUndefined();
  });

  test("day ranges", () => {
    expect(validateDays(undefined, undefined)).toBeNull();
    expect(validateDays("2026-11-01", "2026-11-30")).toBeNull();
    expect(validateDays("2026-11-30", "2026-11-01")).toContain("cannot be before");
    expect(validateDays("11/01/2026", undefined)).toContain("YYYY-MM-DD");
  });

  test("a 422 shows the field message", () => {
    expect(filterErrorMessage(new ApiError(422, "x", { details: [{ message: "from is not a date" }] }))).toBe("from is not a date");
    expect(filterErrorMessage(new ApiError(500, "boom"))).toBeNull();
    expect(filterErrorMessage(new Error("x"))).toBeNull();
  });
});

describe("badges", () => {
  test("OTP states", () => {
    expect(otpStateBadge("verified").tone).toBe("success");
    expect(otpStateBadge("active").tone).toBe("info");
    expect(otpStateBadge("expired").tone).toBe("light");
    expect(otpStateBadge("failed").tone).toBe("error");
  });
  test("SMS not configured is amber", () => {
    expect(smsStatusBadge("not_configured").tone).toBe("warning");
    expect(smsStatusBadge("sent").tone).toBe("success");
  });
  test("user status and presence", () => {
    expect(userStatusBadge("blocked").tone).toBe("error");
    expect(userStatusBadge("suspended").tone).toBe("warning");
    expect(presenceBadge("busy").tone).toBe("warning");
    expect(presenceBadge("offline").tone).toBe("light");
  });
});

describe("display", () => {
  test("long ids are truncated", () => {
    expect(truncateId("abcdefghijklmnop")).toBe("abcdefghij…");
    expect(truncateId("short")).toBe("short");
  });

  test("last seen counts up from the Indian timestamp", () => {
    const now = Date.parse("2026-11-05T13:00:30Z"); // 18:30:30 IST
    expect(agoText("2026-11-05T18:30:00+05:30", now)).toBe("30s ago");
    expect(agoText("2026-11-05T18:27:00+05:30", now)).toBe("3m ago");
    expect(agoText("2026-11-05T16:00:00+05:30", now)).toBe("2h ago");
    expect(agoText(null, now)).toBe("");
  });
});

describe("OTP reveal errors", () => {
  test("each failure has its own message", () => {
    expect(describeRevealError(410, "CODE_PURGED")).toEqual({ message: "This code is no longer stored", purged: true });
    expect(describeRevealError(403, undefined).message).toBe("You don’t have permission to view OTP codes");
    expect(describeRevealError(404, undefined).message).toBe("OTP record not found");
    expect(describeRevealError(429, undefined).message).toBe("Too many requests, wait a minute");
    expect(describeRevealError(500, undefined).purged).toBe(false);
  });
});
