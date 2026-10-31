import { describe, expect, test } from "vitest";
import { ApiError } from "./http";
import {
  countTone,
  describeDecisionError,
  durationText,
  endReasonText,
  looksLikePhone,
  noteProblem,
  openBadge,
  outcomeLabel,
  parseReason,
  parseTab,
  reasonTone,
  searchQuery,
  statusBadge,
  statusForTab,
  suspendWarning,
  truncate,
  urlSafeQuery,
} from "./complaints";

describe("the queue tabs", () => {
  test("open is the default and the other two come from the URL", () => {
    expect(parseTab(null)).toBe("open");
    expect(parseTab("reviewed")).toBe("reviewed");
    expect(parseTab("all")).toBe("all");
    expect(parseTab("junk")).toBe("open");
  });

  test("the status sent to the server", () => {
    expect(statusForTab("open")).toBe("open");
    expect(statusForTab("reviewed")).toBe("reviewed");
    expect(statusForTab("all")).toBeUndefined();
  });

  test("reasons and search", () => {
    expect(parseReason("not_answering")).toBe("not_answering");
    expect(parseReason("nope")).toBeUndefined();
    expect(searchQuery("a")).toBeUndefined();
    expect(searchQuery(" ab ")).toBe("ab");
  });
});

describe("privacy of the search text", () => {
  test("anything with 3 or more digits stays out of the URL", () => {
    expect(looksLikePhone("98765")).toBe(true);
    expect(looksLikePhone("+91 98765 43210")).toBe(true); // spaces between the digits do not hide a phone number
    expect(looksLikePhone("98-76")).toBe(true);
    expect(looksLikePhone("C0001")).toBe(true);
    expect(looksLikePhone("Meera")).toBe(false);
    expect(looksLikePhone("ab12")).toBe(false);
  });

  test("only safe text is put in the URL", () => {
    expect(urlSafeQuery("Meera")).toBe("Meera");
    expect(urlSafeQuery("987")).toBeUndefined();
    expect(urlSafeQuery(undefined)).toBeUndefined();
  });
});

describe("badges", () => {
  test("host complaint count: amber at 2, red at 3 and over", () => {
    expect(countTone(1)).toBeNull();
    expect(countTone(2)).toBe("warning");
    expect(countTone(3)).toBe("error");
    expect(countTone(12)).toBe("error");
  });

  test("status and outcome", () => {
    expect(statusBadge("open", null)).toEqual({ label: "Open", tone: "warning" });
    expect(statusBadge("reviewed", "dismissed")).toEqual({ label: "Dismissed", tone: "light" });
    expect(statusBadge("reviewed", "host_suspended")).toEqual({ label: "Host suspended", tone: "error" });
    expect(outcomeLabel("host_suspended")).toBe("Host suspended");
    expect(outcomeLabel("dismissed")).toBe("Dismissed");
  });

  test("each reason has a tone", () => {
    expect(reasonTone("misbehavior")).toBe("error");
    expect(reasonTone("other")).toBe("light");
  });
});

describe("the call as evidence", () => {
  test("a call that was never answered has no duration", () => {
    expect(durationText(null)).toBe("—");
    expect(durationText(307)).toBe("05:07");
    expect(durationText(0)).toBe("00:00");
  });

  test("end reasons in words, known or not", () => {
    expect(endReasonText("ring_timeout")).toBe("Ring timeout");
    expect(endReasonText("some_new_reason")).toBe("Some new reason");
    expect(endReasonText(null)).toBe("—");
  });

  test("long text is cut at a word", () => {
    expect(truncate("short")).toBe("short");
    const cut = truncate("The host kept asking for my phone number and would not stop even when I said no again and again", 40);
    expect(cut.endsWith("…")).toBe(true);
    expect(cut.length).toBeLessThanOrEqual(41);
    expect(cut).not.toContain("  ");
  });
});

describe("the note", () => {
  test("3 to 500 characters, trimmed", () => {
    expect(noteProblem("ab")).not.toBeNull();
    expect(noteProblem("  abc  ")).toBeNull();
    expect(noteProblem("x".repeat(500))).toBeNull();
    expect(noteProblem("x".repeat(501))).not.toBeNull();
  });
});

describe("the suspend warning", () => {
  test("names the host by the name callers see", () => {
    expect(suspendWarning({ nickName: "Mee", name: "Meera", isSuspended: false })).toContain("Mee will go offline immediately");
    expect(suspendWarning({ nickName: null, name: "Meera", isSuspended: false })).toContain("Meera will go offline");
  });

  test("an already suspended host just gets the complaint closed", () => {
    expect(suspendWarning({ nickName: "Mee", name: "Meera", isSuspended: true })).toBe("This host is already suspended. This will just close the complaint.");
  });
});

describe("decision failures", () => {
  test("someone else decided first", () => {
    expect(describeDecisionError(new ApiError(409, "x", { code: "ALREADY_REVIEWED" })).kind).toBe("reviewed");
  });

  test("the host is no longer active, so only dismissing works", () => {
    const f = describeDecisionError(new ApiError(409, "x", { code: "HOST_UNAVAILABLE" }));
    expect(f.kind).toBe("unavailable");
    expect(f.message).toContain("Dismiss the complaint instead");
  });

  test("403 shows the server's own message", () => {
    expect(describeDecisionError(new ApiError(403, "Suspending a host also needs the Hosts module"))).toEqual({
      kind: "forbidden",
      message: "Suspending a host also needs the Hosts module",
    });
  });

  test("404, 422 and 429", () => {
    expect(describeDecisionError(new ApiError(404, "x")).message).toBe("Complaint not found.");
    expect(describeDecisionError(new ApiError(422, "x", { details: [{ message: "Too short" }] }))).toEqual({ kind: "note", message: "Too short" });
    expect(describeDecisionError(new ApiError(429, "x")).message).toBe("Too many actions, wait a minute.");
  });

  test("no answer or a server error means reload, not guess", () => {
    expect(describeDecisionError(new ApiError(0, "Cannot reach the server", { code: "NETWORK_ERROR" })).kind).toBe("unknown");
    expect(describeDecisionError(new ApiError(503, "x")).kind).toBe("unknown");
    expect(describeDecisionError(new TypeError("x")).kind).toBe("unknown");
  });
});

describe("the menu badge", () => {
  test("a count, 99+ when there is more, nothing when empty", () => {
    expect(openBadge(0, false)).toBeNull();
    expect(openBadge(7, false)).toBe("7");
    expect(openBadge(100, true)).toBe("99+");
  });
});
