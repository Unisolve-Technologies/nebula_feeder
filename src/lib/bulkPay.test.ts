import { describe, expect, test } from "vitest";
import { ApiError } from "./http";
import {
  MAX_BULK,
  buildBulkBody,
  clearLoaded,
  csvCell,
  describeBulkError,
  describeExportError,
  failedIds,
  failureReason,
  isRefusal,
  noteTooLong,
  rangeText,
  resultCsv,
  selectAllLoaded,
  selectedRows,
  summarize,
  toggleHost,
  totalPayable,
  unselectableReason,
  type OverviewRowLike,
} from "./bulkPay";

const row = (id: string, over: Partial<OverviewRowLike> = {}): OverviewRowLike => ({
  hostId: id,
  hostName: `Host ${id}`,
  isSuspended: false,
  canPay: true,
  firstUnpaidDate: "2026-11-03",
  payable: 100,
  ...over,
});

describe("who can be selected", () => {
  test("suspended and nothing-to-pay rows never can", () => {
    expect(unselectableReason({ canPay: true, isSuspended: false })).toBeNull();
    expect(unselectableReason({ canPay: false, isSuspended: true })).toBe("Suspended host");
    expect(unselectableReason({ canPay: false, isSuspended: false })).toBe("Nothing to pay");
  });

  test("toggling adds once and removes", () => {
    expect(toggleHost(["a"], "b", true)).toEqual(["a", "b"]);
    expect(toggleHost(["a", "b"], "b", true)).toEqual(["a", "b"]);
    expect(toggleHost(["a", "b"], "a", false)).toEqual(["b"]);
  });

  test("the cap stops more being added, but not removing or re-adding", () => {
    const full = Array.from({ length: MAX_BULK }, (_, i) => `h${i}`);
    expect(toggleHost(full, "extra", true)).toHaveLength(MAX_BULK);
    expect(toggleHost(full, "extra", true)).not.toContain("extra");
    expect(toggleHost(full, "h5", true)).toHaveLength(MAX_BULK);
    expect(toggleHost(full, "h5", false)).toHaveLength(MAX_BULK - 1);
  });

  test("select all loaded skips rows that cannot be paid and respects the cap", () => {
    const rows = [row("a"), row("b", { canPay: false, isSuspended: true }), row("c")];
    expect(selectAllLoaded([], rows)).toEqual(["a", "c"]);
    expect(selectAllLoaded(["c"], rows)).toEqual(["c", "a"]);
    expect(selectAllLoaded(["x"], rows, 2)).toEqual(["x", "a"]);
  });

  test("clearing the loaded rows keeps hosts that are not loaded", () => {
    expect(clearLoaded(["a", "z"], [row("a"), row("b")])).toEqual(["z"]);
  });

  test("hosts that left the list or can no longer be paid drop out", () => {
    const rows = [row("a"), row("b", { canPay: false })];
    expect(selectedRows(["a", "b", "gone"], rows).map((r) => r.hostId)).toEqual(["a"]);
  });

  test("the total adds in whole paise", () => {
    expect(totalPayable([row("a", { payable: 0.1 }), row("b", { payable: 0.2 })])).toBe(0.3);
    expect(totalPayable([])).toBe(0);
  });

  test("each host's days in the dialog", () => {
    expect(rangeText(row("a"), "2026-11-07")).toBe("3 Nov 2026 to 7 Nov 2026");
  });
});

describe("the request body", () => {
  test("each host carries its own first unpaid day", () => {
    const body = buildBulkBody("2026-11-07", "  Weekly run 8 Nov ", [row("a", { firstUnpaidDate: "2026-11-01" }), row("b", { firstUnpaidDate: "2026-11-04" })]);
    expect(body).toEqual({
      to: "2026-11-07",
      note: "Weekly run 8 Nov",
      items: [
        { hostId: "a", from: "2026-11-01" },
        { hostId: "b", from: "2026-11-04" },
      ],
    });
  });

  test("an empty note is left out", () => {
    expect(buildBulkBody("2026-11-07", "   ", [row("a")])).not.toHaveProperty("note");
  });

  test("the note is at most 200 characters", () => {
    expect(noteTooLong("x".repeat(200))).toBeNull();
    expect(noteTooLong("x".repeat(201))).not.toBeNull();
  });
});

describe("the answer", () => {
  test("headline colour follows how many failed", () => {
    expect(summarize({ requested: 20, paid: 20, failed: 0, totalAmount: 54320 })).toEqual({ text: "Paid 20 of 20 hosts, ₹54,320.00", tone: "success" });
    expect(summarize({ requested: 20, paid: 18, failed: 2, totalAmount: 54320 }).tone).toBe("warning");
    expect(summarize({ requested: 3, paid: 0, failed: 3, totalAmount: 0 }).tone).toBe("error");
    expect(summarize({ requested: 1, paid: 1, failed: 0, totalAmount: 10 }).text).toBe("Paid 1 of 1 host, ₹10.00");
  });

  test("each failure code has its words, and an unknown code shows the server's message", () => {
    expect(failureReason({ code: "HOST_SUSPENDED", message: "x" })).toBe("Host is suspended.");
    expect(failureReason({ code: "NOTHING_TO_PAY", message: "x" })).toBe("Nothing unpaid in this range. Already paid?");
    expect(failureReason({ code: "NOT_POSITIVE", message: "x" })).toBe("Debits cover the earnings. Pick a wider range.");
    expect(failureReason({ code: "BALANCE_MISMATCH", message: "x" })).toContain("Contact the developer");
    expect(failureReason({ code: "NOT_FOUND", message: "x" })).toBe("Host not found.");
    expect(failureReason({ code: "IDEMPOTENCY_KEY_REUSED", message: "x" })).toContain("Start a new run");
    expect(failureReason({ code: "SOMETHING_NEW", message: "Server says no" })).toBe("Server says no");
    expect(failureReason(null)).toBe("Failed.");
  });

  test("failed hosts can stay selected", () => {
    expect(
      failedIds([
        { hostId: "a", status: "paid", payout: { amount: 1 }, error: null },
        { hostId: "b", status: "failed", payout: null, error: { code: "X", message: "m" } },
      ]),
    ).toEqual(["b"]);
  });
});

describe("whole-request errors", () => {
  test("each status has its own wording", () => {
    expect(describeBulkError(new ApiError(400, "x")).message).toBe("A payout covers days up to yesterday.");
    expect(describeBulkError(new ApiError(422, "x", { details: [{ message: "Duplicate host" }] }))).toEqual({ kind: "validation", message: "Duplicate host" });
    expect(describeBulkError(new ApiError(403, "x")).message).toBe("You don’t have permission to pay hosts.");
    expect(describeBulkError(new ApiError(429, "x")).message).toBe("Too many bulk runs. Try again in a minute.");
  });

  test("no answer, a timeout or a server error means check again, never start a new run", () => {
    for (const e of [new ApiError(0, "Cannot reach the server", { code: "NETWORK_ERROR" }), new ApiError(504, "x"), new ApiError(500, "x"), new TypeError("x")]) {
      const f = describeBulkError(e);
      expect(f.kind).toBe("unknown");
      expect(f.message).toContain("Do NOT start a new run");
      expect(isRefusal(f)).toBe(false);
    }
    expect(isRefusal(describeBulkError(new ApiError(400, "x")))).toBe(true);
  });
});

describe("the result as a file", () => {
  test("cells are quoted and formulas are made plain text", () => {
    expect(csvCell("plain")).toBe("plain");
    expect(csvCell('say "hi", ok')).toBe('"say ""hi"", ok"');
    expect(csvCell("=SUM(A1)")).toBe("'=SUM(A1)");
    expect(csvCell("-5")).toBe("'-5");
    expect(csvCell(12.5)).toBe("12.5");
  });

  test("one line per host, no phone numbers", () => {
    const csv = resultCsv([
      { hostName: "Meera", hostId: "h1", status: "paid", amount: 1234.5, reason: "" },
      { hostName: null, hostId: "h2", status: "failed", amount: null, reason: "Host is suspended." },
    ]);
    expect(csv.split("\r\n")).toEqual(["Host,Host id,Status,Amount (INR),Reason", "Meera,h1,Paid,1234.50,", "Unnamed host,h2,Failed,,Host is suspended.", ""]);
  });
});

describe("export errors", () => {
  test("each status has its own wording", () => {
    expect(describeExportError(new ApiError(400, "x"))).toBe("Too many hosts for one file. Pick an earlier date.");
    expect(describeExportError(new ApiError(403, "x"))).toBe("You don’t have permission to download this.");
    expect(describeExportError(new ApiError(429, "x"))).toBe("Too many downloads. Try again in a minute.");
    expect(describeExportError(new ApiError(422, "x"))).toBe("The date was not valid.");
    expect(describeExportError(new TypeError("x"))).toBe("The download failed. Please try again.");
  });
});
