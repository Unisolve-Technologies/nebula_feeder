import { describe, expect, test } from "vitest";
import { ApiError } from "./http";
import { blocksLink, describeLiftError, hostLabel, liftText, liftedBy, liftedText, noteProblem, parseTab, parseUuid, stateBadge, stateForTab } from "./hostBlocks";

const ID = "22222222-2222-4222-8222-222222222222";

describe("the list tabs", () => {
  test("active is the default and the others come from the URL", () => {
    expect(parseTab(null)).toBe("active");
    expect(parseTab("removed")).toBe("removed");
    expect(parseTab("all")).toBe("all");
    expect(parseTab("junk")).toBe("active");
    expect(stateForTab("removed")).toBe("removed");
  });

  test("only real UUIDs are accepted for the host and user filters", () => {
    expect(parseUuid(ID)).toBe(ID);
    expect(parseUuid(` ${ID} `)).toBe(ID);
    expect(parseUuid("not-a-uuid")).toBeUndefined();
    expect(parseUuid(null)).toBeUndefined();
  });

  test("links from other screens use the All tab so lifted blocks show", () => {
    expect(blocksLink({ hostId: ID })).toBe(`/host-blocks?state=all&hostId=${ID}`);
    expect(blocksLink({ userId: ID })).toBe(`/host-blocks?state=all&userId=${ID}`);
    expect(blocksLink({ hostId: ID, userId: "abc" })).toBe(`/host-blocks?state=all&hostId=${ID}&userId=abc`);
  });
});

describe("labels", () => {
  test("state badges", () => {
    expect(stateBadge("active")).toEqual({ label: "Active", tone: "success" });
    expect(stateBadge("removed")).toEqual({ label: "Lifted", tone: "light" });
  });

  test("who lifted it", () => {
    expect(liftedBy({ by: "host" })).toBe("by host");
    expect(liftedBy({ by: "admin" })).toBe("by admin");
    expect(liftedBy({ by: null })).toBe("Account deleted");
  });

  test("lifted text carries the time", () => {
    expect(liftedText({ by: "admin", at: "2026-11-05T18:00:00+05:30", adminId: null, note: null })).toBe("by admin · 05 Nov 2026, 6:00 PM IST");
    expect(liftedText({ by: null, at: null, adminId: null, note: null })).toBe("Account deleted");
  });

  test("the host is named by what callers see", () => {
    expect(hostLabel({ nickName: "Honey", name: "Meera" })).toBe("Honey");
    expect(hostLabel({ nickName: " ", name: "Meera" })).toBe("Meera");
    expect(hostLabel({ nickName: null, name: "Meera" })).toBe("Meera");
  });
});

describe("the lift dialog", () => {
  test("text names both people and says nobody is told", () => {
    expect(liftText({ name: "Asha", customerCode: "C1" }, { nickName: "Honey", name: "Meera" })).toBe(
      "Asha will be able to see and call Honey again. Neither of them will be notified.",
    );
    expect(liftText({ name: null, customerCode: "C1" }, { nickName: null, name: "Meera" })).toContain("C1 will be able to see and call Meera again");
  });

  test("the reason is 3 to 500 characters, trimmed", () => {
    expect(noteProblem("ab")).not.toBeNull();
    expect(noteProblem("  by mistake ")).toBeNull();
    expect(noteProblem("x".repeat(501))).not.toBeNull();
  });
});

describe("lift errors", () => {
  test("already lifted refreshes the row", () => {
    expect(describeLiftError(new ApiError(409, "x", { code: "ALREADY_REMOVED" }))).toEqual({ kind: "already", message: "This block was already lifted." });
  });

  test("not found, forbidden, reason and rate limit", () => {
    expect(describeLiftError(new ApiError(404, "x", { code: "NOT_FOUND" })).message).toBe("Block not found.");
    expect(describeLiftError(new ApiError(403, "x")).message).toBe("You don’t have permission to do this.");
    expect(describeLiftError(new ApiError(422, "x", { details: [{ message: "Too short" }] }))).toEqual({ kind: "note", message: "Too short" });
    expect(describeLiftError(new ApiError(429, "x")).message).toBe("Too many requests. Try again in a minute.");
  });

  test("anything else is a general failure", () => {
    expect(describeLiftError(new TypeError("x")).kind).toBe("other");
    expect(describeLiftError(new ApiError(500, "boom")).message).toBe("boom");
  });
});
