import { describe, expect, test } from "vitest";
import { ApiError } from "./http";
import {
  CONFIRM_PHRASE,
  describeResetError,
  formatCount,
  isProduction,
  moneyText,
  phraseOk,
  resetButton,
  resetDoneText,
  type PreviewLike,
} from "./resetData";

const preview = (over: Partial<PreviewLike> = {}): PreviewLike => ({ allowed: true, blockedReason: null, total: 120, moneyInWallets: 1234.5, ...over });

describe("the confirmation phrase", () => {
  test("only the exact phrase counts", () => {
    expect(phraseOk(CONFIRM_PHRASE)).toBe(true);
    expect(phraseOk("reset all data")).toBe(false);
    expect(phraseOk(" RESET ALL DATA")).toBe(false);
    expect(phraseOk("RESET ALL DATA ")).toBe(false);
    expect(phraseOk("RESET  ALL DATA")).toBe(false);
    expect(phraseOk("CLEAR CALL DATA")).toBe(false);
    expect(phraseOk("")).toBe(false);
  });
});

describe("the reset button", () => {
  test("works only when allowed and there is something to delete", () => {
    expect(resetButton(preview())).toEqual({ enabled: true, label: "Reset all data" });
  });

  test("nothing to reset", () => {
    expect(resetButton(preview({ total: 0 }))).toEqual({ enabled: false, label: "Nothing to reset" });
  });

  test("not allowed or production keeps it off, whatever the total", () => {
    expect(resetButton(preview({ allowed: false })).enabled).toBe(false);
    expect(resetButton(preview({ blockedReason: "PRODUCTION", allowed: true })).enabled).toBe(false);
    expect(resetButton(preview({ allowed: false, total: 0 })).label).toBe("Reset all data");
  });

  test("a production refusal locks it for good", () => {
    expect(resetButton(preview(), true).enabled).toBe(false);
    expect(isProduction({ blockedReason: "PRODUCTION" })).toBe(true);
    expect(isProduction({ blockedReason: null })).toBe(false);
  });
});

describe("wording", () => {
  test("money and totals", () => {
    expect(moneyText(1234.5)).toBe("₹1,234.50 in wallets will disappear.");
    expect(resetDoneText(1200)).toBe("Reset done. 1,200 records deleted.");
    expect(resetDoneText(1)).toBe("Reset done. 1 record deleted.");
    expect(formatCount(123456)).toBe("1,23,456");
  });
});

describe("failures", () => {
  test("production locks the screen", () => {
    expect(describeResetError(new ApiError(403, "x", { code: "RESET_DISABLED_IN_PRODUCTION" })).kind).toBe("locked");
  });

  test("any other 403 is for non super admins", () => {
    expect(describeResetError(new ApiError(403, "x", { code: "FORBIDDEN" }))).toEqual({ kind: "forbidden", message: "Only the super admin can reset data." });
  });

  test("a wrong phrase shows the field message", () => {
    expect(describeResetError(new ApiError(422, "x", { details: [{ message: "Wrong phrase" }] }))).toEqual({ kind: "phrase", message: "Wrong phrase" });
    expect(describeResetError(new ApiError(422, "x")).message).toContain("RESET ALL DATA");
  });

  test("rate limit", () => {
    expect(describeResetError(new ApiError(429, "x")).message).toBe("Too many attempts. Try again in a while.");
  });

  test("no answer, a timeout or a server error means the outcome is unknown", () => {
    expect(describeResetError(new ApiError(0, "Cannot reach the server", { code: "NETWORK_ERROR" })).kind).toBe("unknown");
    expect(describeResetError(new ApiError(504, "gateway timeout")).kind).toBe("unknown");
    expect(describeResetError(new TypeError("x")).kind).toBe("unknown");
  });

  test("anything else says nothing was deleted", () => {
    expect(describeResetError(new ApiError(400, "")).message).toContain("Nothing was deleted");
  });
});
