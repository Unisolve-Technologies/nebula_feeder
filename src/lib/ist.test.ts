// Run with: npm test
import { execFileSync } from "node:child_process";
import { expect, test } from "vitest";
import {
  formatIstDateTime,
  isEndAfterStart,
  isValidInputValue,
  nowInputValue,
  parseIst,
  toApiValue,
  toInputValue,
} from "./ist";
import { describeRule, offerStatus } from "./planOffer";

test("a typed picker value is sent unchanged", () => {
  expect(toApiValue("2026-11-01T00:00")).toBe("2026-11-01T00:00");
  expect(toApiValue("")).toBe(null);
  expect(toApiValue("   ")).toBe(null);
});

test("an IST value displays as IST", () => {
  expect(formatIstDateTime("2026-11-01T18:00:00+05:30")).toBe("01 Nov 2026, 6:00 PM IST");
  expect(formatIstDateTime("2026-11-30T23:59:00+05:30")).toBe("30 Nov 2026, 11:59 PM IST");
  expect(formatIstDateTime("2026-11-01T00:00:00+05:30")).toBe("01 Nov 2026, 12:00 AM IST");
  expect(formatIstDateTime("2026-11-01T12:05:00+05:30")).toBe("01 Nov 2026, 12:05 PM IST");
});

test("a UTC value is shown in IST, not left as UTC", () => {
  expect(formatIstDateTime("2026-11-01T12:30:00Z")).toBe("01 Nov 2026, 6:00 PM IST");
  expect(formatIstDateTime("2026-10-31T19:00:00Z")).toBe("01 Nov 2026, 12:30 AM IST");
});

test("empty and invalid values show a dash", () => {
  expect(formatIstDateTime(null)).toBe("—");
  expect(formatIstDateTime("not a date")).toBe("—");
});

test("the picker value round-trips through the API form", () => {
  expect(toInputValue("2026-11-01T18:00:00+05:30")).toBe("2026-11-01T18:00");
  expect(toInputValue("2026-11-01T12:30:00Z")).toBe("2026-11-01T18:00");
  expect(toInputValue(null)).toBe("");
  expect(parseIst("2026-11-01T18:00")).toBe(Date.parse("2026-11-01T18:00:00+05:30"));
});

test("picker values are validated as real dates", () => {
  expect(isValidInputValue("2026-11-01T00:00")).toBe(true);
  expect(isValidInputValue("2026-02-30T10:00")).toBe(false);
  expect(isValidInputValue("2026-11-01T24:00")).toBe(false);
  expect(isValidInputValue("2026-11-01")).toBe(false);
  expect(isValidInputValue("2026-11-01T10:00Z")).toBe(false);
});

test("the end must be after the start", () => {
  expect(isEndAfterStart("2026-11-01T10:00", "2026-11-01T10:01")).toBe(true);
  expect(isEndAfterStart("2026-11-01T10:00", "2026-11-01T10:00")).toBe(false);
  expect(isEndAfterStart("2026-11-02T10:00", "2026-11-01T10:00")).toBe(false);
  expect(isEndAfterStart("", "2026-11-01T10:00")).toBe(true);
});

test("the current IST time is derived from UTC, not from the machine", () => {
  expect(nowInputValue(Date.parse("2026-11-01T12:30:00Z"))).toBe("2026-11-01T18:00");
});

test("results do not depend on the browser's time zone", () => {
  const script = `
    import { formatIstDateTime, toInputValue, nowInputValue } from './src/lib/ist.ts';
    console.log([
      formatIstDateTime('2026-11-01T18:00:00+05:30'),
      toInputValue('2026-11-01T12:30:00Z'),
      nowInputValue(Date.parse('2026-11-01T12:30:00Z')),
    ].join('|'));`;
  for (const TZ of ["UTC", "America/Los_Angeles", "Asia/Tokyo", "Pacific/Kiritimati", "Asia/Kolkata"]) {
    const out = execFileSync(
      process.execPath,
      ["--experimental-strip-types", "--no-warnings", "--input-type=module", "-e", script],
      { env: { ...process.env, TZ }, encoding: "utf8" },
    ).trim();
    expect(out, `TZ=${TZ}`).toBe("01 Nov 2026, 6:00 PM IST|2026-11-01T18:00|2026-11-01T18:00");
  }
  // Five Node processes are started one after another, which can pass 5 seconds on a busy machine.
}, 30_000);

test("offer status follows the rules and the current IST time", () => {
  const now = Date.parse("2026-11-10T12:00:00+05:30");
  const rule = (startsAt: string | null, endsAt: string | null, isActive = true) => ({ startsAt, endsAt, isActive });

  expect(offerStatus({ isActive: false, rules: [rule(null, null)] }, now).kind).toBe("off");
  expect(offerStatus({ isActive: true, rules: [] }, now).kind).toBe("none");
  expect(offerStatus({ isActive: true, rules: [rule(null, null, false)] }, now).kind).toBe("none");
  expect(offerStatus({ isActive: true, rules: [rule(null, null)] }, now).kind).toBe("live");
  expect(offerStatus({ isActive: true, rules: [rule("2026-11-01T00:00:00+05:30", "2026-11-30T23:59:00+05:30")] }, now).kind).toBe("live");
  expect(offerStatus({ isActive: true, rules: [rule("2026-12-05T00:00:00+05:30", null), rule("2026-11-20T09:00:00+05:30", null)] }, now)).toEqual({ kind: "scheduled", startsAt: "2026-11-20T09:00:00+05:30" });
  expect(offerStatus({ isActive: true, rules: [rule("2026-11-01T00:00:00+05:30", "2026-11-05T00:00:00+05:30")] }, now).kind).toBe("ended");
  // One live rule is enough, even if another has ended.
  expect(offerStatus({ isActive: true, rules: [rule(null, "2026-11-05T00:00:00+05:30"), rule(null, null)] }, now).kind).toBe("live");
});

test("a rule reads as one sentence", () => {
  expect(describeRule({ audience: "new_users", perUserLimit: 1, startsAt: "2026-11-01T00:00:00+05:30", endsAt: "2026-11-30T23:59:00+05:30" })).toBe("New users only - one purchase each - 01 Nov 2026, 12:00 AM IST to 30 Nov 2026, 11:59 PM IST");
  expect(describeRule({ audience: "all", perUserLimit: null, startsAt: null, endsAt: null })).toBe("Everybody - no end date");
  expect(describeRule({ audience: "all", perUserLimit: 3, startsAt: "2026-11-01T18:00:00+05:30", endsAt: null })).toBe("Everybody - up to 3 purchases each - from 01 Nov 2026, 6:00 PM IST, no end date");
});
