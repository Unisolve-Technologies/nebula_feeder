import { describe, expect, test } from "vitest";
import {
  billedLabel,
  datePresets,
  endedByTone,
  filtersFromParams,
  filtersToQuery,
  formatDuration,
  isErrorEvent,
  isLiveStatus,
  isTerminalStatus,
  leaveCodeLabel,
  sortTimeline,
  statusTone,
  timelineSourceTone,
  timelineTitle,
  validateRange,
} from "./calls";
import { formatIstDateTimeSeconds, istDate, shiftDate, startOfMonth } from "./ist";

describe("duration (mm:ss)", () => {
  test("pads minutes and seconds", () => {
    expect(formatDuration(0)).toBe("00:00");
    expect(formatDuration(7)).toBe("00:07");
    expect(formatDuration(65)).toBe("01:05");
    expect(formatDuration(599)).toBe("09:59");
  });

  test("minutes are not capped at 59", () => {
    expect(formatDuration(3600)).toBe("60:00");
    expect(formatDuration(7325)).toBe("122:05");
  });

  test("a call that never went live shows a dash, not 00:00", () => {
    expect(formatDuration(null)).toBe("-");
    expect(formatDuration(undefined)).toBe("-");
  });

  test("fractions floor and negatives clamp", () => {
    expect(formatDuration(59.9)).toBe("00:59");
    expect(formatDuration(-5)).toBe("00:00");
  });

  test("billed minutes label", () => {
    expect(billedLabel(3)).toBe("(3 min billed)");
    expect(billedLabel(0)).toBe("(0 min billed)");
    expect(billedLabel(null)).toBe("");
  });
});

describe("IST date presets", () => {
  // 2026-11-05 23:30 UTC is already 2026-11-06 05:00 in India.
  const now = Date.parse("2026-11-05T23:30:00Z");

  test("today is the Indian date, not the UTC date", () => {
    expect(istDate(now)).toBe("2026-11-06");
    expect(datePresets(now).today).toEqual({ from: "2026-11-06", to: "2026-11-06" });
  });

  test("yesterday, last 7 days and this month", () => {
    const p = datePresets(now);
    expect(p.yesterday).toEqual({ from: "2026-11-05", to: "2026-11-05" });
    expect(p.last7).toEqual({ from: "2026-10-31", to: "2026-11-06" });
    expect(p.month).toEqual({ from: "2026-11-01", to: "2026-11-06" });
  });

  test("crossing month and year boundaries", () => {
    expect(shiftDate("2026-03-01", -1)).toBe("2026-02-28");
    expect(shiftDate("2027-01-01", -1)).toBe("2026-12-31");
    expect(startOfMonth("2026-12-31")).toBe("2026-12-01");
    expect(datePresets(Date.parse("2027-01-03T10:00:00Z")).last7.from).toBe("2026-12-28");
  });

  test("presets are plain dates, never UTC timestamps", () => {
    for (const range of Object.values(datePresets(now))) {
      expect(range.from).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(range.to).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });
});

describe("date filter values sent to the API", () => {
  test("a plain date stays a plain date", () => {
    const q = filtersToQuery({ from: "2026-11-05", to: "2026-11-05" });
    expect(q.get("from")).toBe("2026-11-05");
    expect(q.get("to")).toBe("2026-11-05");
  });

  test("a date and time is sent as typed (that minute, IST), with no Z", () => {
    const q = filtersToQuery({ from: "2026-11-05T18:30", to: "2026-11-05T19:00" });
    expect(q.get("from")).toBe("2026-11-05T18:30");
    expect(q.get("to")).toBe("2026-11-05T19:00");
    expect(q.toString()).not.toMatch(/Z/);
  });

  test("a search under 2 characters is not sent; longer ones are trimmed", () => {
    expect(filtersToQuery({ q: "a" }).has("q")).toBe(false);
    expect(filtersToQuery({ q: " " }).has("q")).toBe(false);
    expect(filtersToQuery({ q: " 98 " }).get("q")).toBe("98");
  });

  test("empty filters produce an empty query", () => {
    expect(filtersToQuery({}).toString()).toBe("");
  });

  test("filters round-trip through the URL and invalid values are dropped", () => {
    const params = new URLSearchParams(
      "from=2026-11-05&to=2026-11-06T10:00&status=ended&callType=video&endReason=low_balance&q=NB10&callerId=8b0c3b34-1c52-4c8b-9a2a-0d6b6f2d9f11",
    );
    expect(filtersFromParams(params)).toEqual({
      from: "2026-11-05",
      to: "2026-11-06T10:00",
      status: "ended",
      callType: "video",
      endReason: "low_balance",
      q: "NB10",
      callerId: "8b0c3b34-1c52-4c8b-9a2a-0d6b6f2d9f11",
    });
    const bad = new URLSearchParams("from=yesterday&status=bogus&callType=text&endReason=x&callerId=123&to=2026-11-05T10:00:00Z");
    expect(filtersFromParams(bad)).toEqual({});
  });

  test("to before from is rejected, same day is fine", () => {
    expect(validateRange({ from: "2026-11-06", to: "2026-11-05" })).not.toBeNull();
    expect(validateRange({ from: "2026-11-05", to: "2026-11-05" })).toBeNull();
    expect(validateRange({ from: "2026-11-05T18:30", to: "2026-11-05T18:00" })).not.toBeNull();
    expect(validateRange({ from: "2026-11-05T18:30", to: "2026-11-05" })).toBeNull();
    expect(validateRange({ from: "2026-11-05" })).toBeNull();
  });
});

describe("end-reason chip colours", () => {
  test("caller and host are blue, system amber, admin purple", () => {
    expect(endedByTone("caller")).toBe("blue");
    expect(endedByTone("host")).toBe("blue");
    expect(endedByTone("system")).toBe("amber");
    expect(endedByTone("admin")).toBe("purple");
  });

  test("unknown or missing is neutral", () => {
    expect(endedByTone(null)).toBe("gray");
    expect(endedByTone(undefined)).toBe("gray");
  });

  test("status chips and the live/terminal split", () => {
    expect(statusTone("ended")).toBe("green");
    expect(statusTone("failed")).toBe("red");
    expect(statusTone("ongoing")).toBe("blue");
    expect(statusTone("missed")).toBe("gray");
    expect(isLiveStatus("ringing")).toBe(true);
    expect(isLiveStatus("accepted")).toBe(true);
    expect(isLiveStatus("ongoing")).toBe(true);
    expect(isLiveStatus("ended")).toBe(false);
    expect(isTerminalStatus("ended")).toBe(true);
    expect(isTerminalStatus("ongoing")).toBe(false);
    expect(isTerminalStatus("initiated")).toBe(false);
  });
});

describe("timeline", () => {
  test("known types get friendly titles", () => {
    expect(timelineTitle("app.joined")).toBe("App reported joining");
    expect(timelineTitle("call.live")).toBe("Call went live (billing started)");
    expect(timelineTitle("agora.join")).toBe("Agora: joined");
    expect(timelineTitle("agora.leave")).toBe("Agora: left");
    expect(timelineTitle("deadline.extended")).toBe("End time extended (recharge)");
    expect(timelineTitle("agora.kick")).toBe("Removed from the channel");
    expect(timelineTitle("audit.missing")).toBe("A person was missing from the channel");
  });

  test("client.* and error.* use their suffix", () => {
    expect(timelineTitle("client.reconnecting")).toBe("App reported: reconnecting");
    expect(timelineTitle("error.presence")).toBe("Agora problem: presence");
  });

  test("an unknown type is shown as-is", () => {
    expect(timelineTitle("something.new")).toBe("something.new");
  });

  test("only error.* entries are highlighted", () => {
    expect(isErrorEvent("error.presence")).toBe(true);
    expect(isErrorEvent("agora.kick")).toBe(false);
  });

  test("source badge colours", () => {
    expect(timelineSourceTone("api")).toBe("gray");
    expect(timelineSourceTone("app")).toBe("blue");
    expect(timelineSourceTone("agora")).toBe("green");
    expect(timelineSourceTone("agora_rest")).toBe("orange");
  });

  test("oldest first, original untouched", () => {
    const events = [
      { at: "2026-11-05T18:31:00+05:30", type: "b" },
      { at: "2026-11-05T18:30:05+05:30", type: "a" },
    ];
    expect(sortTimeline(events).map((e) => e.type)).toEqual(["a", "b"]);
    expect(events[0].type).toBe("b");
  });

  test("times show seconds in IST", () => {
    expect(formatIstDateTimeSeconds("2026-11-05T18:30:15+05:30")).toBe("05 Nov 2026, 6:30:15 PM IST");
    expect(formatIstDateTimeSeconds("2026-11-05T13:00:07Z")).toBe("05 Nov 2026, 6:30:07 PM IST");
    expect(formatIstDateTimeSeconds(null)).toBe("—");
  });

  test("Agora leave codes", () => {
    expect(leaveCodeLabel(1)).toBe("Left normally");
    expect(leaveCodeLabel(2)).toBe("Connection timed out (network)");
    expect(leaveCodeLabel(3)).toBe("Removed from the channel");
    expect(leaveCodeLabel(null)).toBe("-");
    expect(leaveCodeLabel(9)).toBe("Code 9");
  });
});
