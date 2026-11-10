import { describe, expect, it } from "vitest";
import {
  areaCoverage,
  categorySplit,
  computeStats,
  feelingTrend,
  formatMinutes,
  weekSeries,
} from "../src/features/timer/stats";
import type { BreakRecord } from "../src/features/timer/timerStore";

// Wednesday 11 Nov 2026, 15:00 local.
const NOW = new Date(2026, 10, 11, 15, 0, 0);
const at = (daysAgo: number, hour = 10): string =>
  new Date(2026, 10, 11 - daysAgo, hour, 0, 0).toISOString();
const rec = (daysAgo: number, extra: Partial<BreakRecord> = {}): BreakRecord => ({
  at: at(daysAgo),
  category: "stretch",
  minutes: 5,
  completed: true,
  ...extra,
});

describe("computeStats", () => {
  it("handles an empty history", () => {
    expect(computeStats([], NOW)).toEqual({
      currentStreak: 0, bestStreak: 0, totalBreaks: 0, totalMinutes: 0,
      thisWeek: 0, weekMinutes: 0, today: 0,
    });
  });
  it("counts a streak ending today", () => {
    const s = computeStats([rec(2), rec(1), rec(0), rec(0)], NOW);
    expect(s.currentStreak).toBe(3);
    expect(s.today).toBe(2);
  });
  it("forgives today if yesterday was logged", () => {
    expect(computeStats([rec(2), rec(1)], NOW).currentStreak).toBe(2);
  });
  it("breaks the streak after a missed day but remembers the best", () => {
    const s = computeStats([rec(6), rec(5), rec(4), rec(2)], NOW);
    expect(s.currentStreak).toBe(0);
    expect(s.bestStreak).toBe(3);
  });
  it("ignores skipped breaks", () => {
    const s = computeStats([rec(0, { completed: false })], NOW);
    expect(s).toMatchObject({ currentStreak: 0, totalBreaks: 0, totalMinutes: 0, today: 0 });
  });
  it("buckets by local day, not UTC", () => {
    // 23:30 yesterday and 00:30 today are different days even though <24h apart.
    const late = new Date(2026, 10, 10, 23, 30).toISOString();
    const early = new Date(2026, 10, 11, 0, 30).toISOString();
    const s = computeStats([rec(0, { at: late }), rec(0, { at: early })], NOW);
    expect(s.currentStreak).toBe(2);
    expect(s.today).toBe(1);
  });
  it("uses a 7-calendar-day window including today", () => {
    const s = computeStats([rec(6, { at: at(6, 1) }), rec(7, { at: at(7, 23) })], NOW);
    expect(s.thisWeek).toBe(1);
  });
  it("prefers real elapsed seconds over the scheduled minutes", () => {
    const s = computeStats([rec(0, { minutes: 5, seconds: 90 }), rec(0, { minutes: 5 })], NOW);
    expect(s.totalMinutes).toBe(7); // 1.5 + 5, rounded
  });
  it("ignores corrupt records and future-dated ones don't inflate the streak", () => {
    const junk = [
      rec(0, { at: "not a date" }),
      rec(0, { minutes: NaN }),
      rec(0, { minutes: -10 }),
      rec(-3),
    ];
    const s = computeStats(junk, NOW);
    expect(s.currentStreak).toBe(1);
    expect(s.totalMinutes).toBe(5);
    expect(Number.isFinite(s.weekMinutes)).toBe(true);
  });
  it("survives streaks across month, year and DST boundaries", () => {
    const march = new Date(2026, 2, 9, 12); // day after US spring-forward
    const hist = [0, 1, 2, 3].map((d) => ({ ...rec(0), at: new Date(2026, 2, 9 - d, 12).toISOString() }));
    expect(computeStats(hist, march).currentStreak).toBe(4);
    const jan = new Date(2027, 0, 1, 9);
    const ny = [0, 1, 2].map((d) => ({ ...rec(0), at: new Date(2027, 0, 1 - d, 8).toISOString() }));
    expect(computeStats(ny, jan)).toMatchObject({ currentStreak: 3, bestStreak: 3 });
  });
  it("terminates on a very long history", () => {
    const hist = Array.from({ length: 2000 }, (_, i) => rec(i));
    expect(computeStats(hist, NOW).currentStreak).toBe(2000);
  });
});

describe("weekSeries", () => {
  it("returns 7 buckets ending today", () => {
    const w = weekSeries([rec(0, { seconds: 120 }), rec(0), rec(6), rec(7)], NOW);
    expect(w).toHaveLength(7);
    expect(w[6]).toMatchObject({ isToday: true, breaks: 2, minutes: 7 });
    expect(w[0].breaks).toBe(1);
    expect(w.reduce((s, d) => s + d.breaks, 0)).toBe(3);
  });
});

describe("areaCoverage / categorySplit / feelingTrend", () => {
  it("counts each area once per break and ignores unknown areas", () => {
    const c = areaCoverage(
      [
        rec(0, { areas: ["neck", "neck", "back"] }),
        rec(1, { areas: ["neck"] }),
        rec(9, { areas: ["legs"] }),
        rec(0, { areas: ["tail" as never] }),
        rec(0, { completed: false, areas: ["hips"] }),
      ],
      NOW,
    );
    expect(c).toMatchObject({ neck: 2, back: 1, legs: 0, hips: 0 });
    expect(Object.keys(c)).toHaveLength(7);
  });
  it("splits by category", () => {
    const s = categorySplit([rec(0), rec(1, { category: "move" }), rec(20, { category: "move" })], NOW);
    expect(s).toEqual({ stretch: 1, strength: 0, move: 1, meditate: 0 });
  });
  it("averages check-ins and compares with the previous week", () => {
    const t = feelingTrend(
      [rec(0, { feeling: 4 }), rec(1, { feeling: 5 }), rec(8, { feeling: 2 }), rec(0), rec(0, { feeling: 9 })],
      NOW,
    );
    expect(t).toEqual({ average: 4.5, previous: 2, count: 2 });
    expect(feelingTrend([], NOW)).toEqual({ average: null, previous: null, count: 0 });
  });
});

describe("formatMinutes", () => {
  it("formats", () => {
    expect(formatMinutes(0)).toBe("0m");
    expect(formatMinutes(59.6)).toBe("1h");
    expect(formatMinutes(125)).toBe("2h 5m");
    expect(formatMinutes(-3)).toBe("0m");
  });
});
