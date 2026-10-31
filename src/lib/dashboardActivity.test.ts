import { describe, expect, test } from "vitest";
import { callActivity, chartRange, maintenanceActivity, mergeActivity, payoutActivity, signupActivity, type ActivityItem } from "./dashboardActivity";

const item = (id: string, at: number): ActivityItem => ({ id, kind: "call", at, title: id, detail: "", to: "/" });

describe("chart days", () => {
  test("14 days ending on the server's today", () => {
    expect(chartRange("2026-11-15")).toEqual({ from: "2026-11-02", to: "2026-11-15" });
    expect(chartRange("2026-03-05", 7)).toEqual({ from: "2026-02-27", to: "2026-03-05" });
  });
});

describe("feed items", () => {
  test("a call names the caller and the host", () => {
    const c = callActivity({
      id: "c1",
      requestedAt: "2026-11-05T18:30:00+05:30",
      status: "ended",
      caller: { name: null, customerCode: "C0001" },
      host: { name: "Real Name", customerCode: "H1", nickName: "Nick" },
    });
    expect(c).toMatchObject({ id: "call-c1", title: "Call ended", detail: "C0001 → Nick", to: "/calls?call=c1" });
    expect(c.at).toBe(Date.parse("2026-11-05T13:00:00Z"));
  });

  test("a sign-up links to the user list for that customer", () => {
    const s = signupActivity({ id: "u1", customerCode: "C 9", name: "Asha", phone: "+919876500000", joinedAt: "2026-11-05T10:00:00+05:30" });
    expect(s.detail).toBe("Asha · +919876500000");
    expect(s.to).toBe("/users?q=C%209");
  });

  test("a paid payout and a reversed one", () => {
    const base = { id: "p1", hostName: "Ravi", hostPhone: null, amount: 1234.5, paidAt: "2026-11-05T10:00:00+05:30", reversedAt: null };
    expect(payoutActivity({ ...base, status: "paid" })).toMatchObject({ title: "Payout paid", detail: "Ravi · ₹1,234.50", to: "/payouts/p1" });
    const rev = payoutActivity({ ...base, status: "reversed", reversedAt: "2026-11-06T10:00:00+05:30" });
    expect(rev.title).toBe("Payout reversed");
    expect(rev.at).toBeGreaterThan(payoutActivity({ ...base, status: "paid" }).at);
  });

  test("a payout with no host name falls back to the phone, then a generic word", () => {
    const base = { id: "p2", amount: 10, paidAt: "2026-11-05T10:00:00+05:30", status: "paid", reversedAt: null };
    expect(payoutActivity({ ...base, hostName: null, hostPhone: "+91 99" }).detail).toBe("+91 99 · ₹10.00");
    expect(payoutActivity({ ...base, hostName: null, hostPhone: null }).detail).toBe("A host · ₹10.00");
  });

  test("a maintenance change", () => {
    const m = maintenanceActivity({ id: "m1", scope: "app", action: "enabled", at: "2026-11-05T10:00:00+05:30", title: "Back soon" });
    expect(m).toMatchObject({ title: "App maintenance switched on", detail: "Back soon", to: "/maintenance?tab=history&scope=app" });
  });
});

describe("merging", () => {
  test("newest first across sources, capped", () => {
    const merged = mergeActivity([[item("a", 1), item("b", 5)], [item("c", 3)]], 2);
    expect(merged.map((i) => i.id)).toEqual(["b", "c"]);
  });

  test("an unreadable time is dropped, and no sources gives an empty feed", () => {
    expect(mergeActivity([[item("x", NaN), item("y", 2)]]).map((i) => i.id)).toEqual(["y"]);
    expect(mergeActivity([])).toEqual([]);
  });

  test("keeps at most ten by default", () => {
    const many = Array.from({ length: 25 }, (_, i) => item(`i${i}`, i));
    expect(mergeActivity([many])).toHaveLength(10);
    expect(mergeActivity([many])[0].id).toBe("i24");
  });
});
