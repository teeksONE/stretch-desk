import { describe, expect, it } from "vitest";
import {
  SHARE_PREFIX,
  buildLeaderboard,
  buildSnapshot,
  cleanName,
  decodeSnapshot,
  encodeSnapshot,
  isStale,
  shareText,
  type Snapshot,
} from "../src/features/social/share";

const NOW = new Date(2026, 10, 11, 15);
const snap = (over: Partial<Snapshot> = {}): Snapshot => ({
  uid: "user-123456",
  name: "Sam",
  streak: 3,
  weekBreaks: 12,
  weekMinutes: 58,
  totalBreaks: 140,
  totalMinutes: 690,
  at: NOW.toISOString(),
  ...over,
});
const forge = (payload: unknown) =>
  SHARE_PREFIX +
  btoa(JSON.stringify(payload)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

describe("share codes", () => {
  it("round-trips, including unicode names", () => {
    for (const name of ["Sam", "Zoë Müller", "山田さん", "🔥 Tee"]) {
      const s = snap({ name });
      const r = decodeSnapshot(encodeSnapshot(s));
      expect(r).toEqual({ ok: true, snapshot: s });
    }
  });
  it("tolerates whitespace and line wraps from chat apps", () => {
    const code = encodeSnapshot(snap());
    const wrapped = `  ${code.slice(0, 20)}\n ${code.slice(20)} \n`;
    expect(decodeSnapshot(wrapped).ok).toBe(true);
  });
  it("rejects junk with a helpful message", () => {
    for (const bad of ["", "   ", "hello", "SD1-", "SD1-!!!!", "SD1-" + "A".repeat(700), "SD2-abc", forge({ a: 1 }), forge([1, 2, 3]), forge(null)]) {
      const r = decodeSnapshot(bad);
      expect(r.ok, bad).toBe(false);
      if (!r.ok) expect(r.error.length).toBeGreaterThan(5);
    }
  });
  it("rejects forged fields", () => {
    const good = ["user-123456", "Sam", 1, 2, 3, 4, 5, NOW.toISOString()];
    const tamper = (i: number, v: unknown) => forge(good.map((x, j) => (j === i ? v : x)));
    expect(decodeSnapshot(forge(good)).ok).toBe(true);
    expect(decodeSnapshot(tamper(0, "x")).ok).toBe(false); // uid too short
    expect(decodeSnapshot(tamper(0, "<script>alert(1)</script>")).ok).toBe(false);
    expect(decodeSnapshot(tamper(1, "   ")).ok).toBe(false);
    expect(decodeSnapshot(tamper(1, 42)).ok).toBe(false);
    expect(decodeSnapshot(tamper(2, -1)).ok).toBe(false);
    expect(decodeSnapshot(tamper(3, "12")).ok).toBe(false);
    expect(decodeSnapshot(tamper(4, null)).ok).toBe(false);
    expect(decodeSnapshot(tamper(7, "yesterday-ish")).ok).toBe(false);
  });
  it("clamps absurd numbers and long names", () => {
    const r = decodeSnapshot(forge(["user-123456", "N".repeat(100), 1e12, 1e12, 1e12, 1.7, 2, NOW.toISOString()]));
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.snapshot.name).toHaveLength(24);
      expect(r.snapshot.weekMinutes).toBe(7 * 24 * 60);
      expect(r.snapshot.totalBreaks).toBe(2);
    }
  });
});

describe("cleanName", () => {
  it("trims, collapses whitespace, strips control chars", () => {
    expect(cleanName("  Sam \n\t  K  ")).toBe("Sam K");
    expect(cleanName("a\u0000b\u0007c")).toBe("abc");
    expect(cleanName("")).toBe("");
  });
  it("doesn't split emoji when truncating", () => {
    const n = cleanName("😀".repeat(40));
    expect(Array.from(n)).toHaveLength(24);
    expect(n.endsWith("😀")).toBe(true);
  });
});

describe("buildSnapshot", () => {
  it("summarises history and falls back to Anonymous", () => {
    const history = [
      { at: NOW.toISOString(), category: "stretch" as const, minutes: 5, completed: true },
      { at: NOW.toISOString(), category: "move" as const, minutes: 5, completed: false },
    ];
    const s = buildSnapshot("user-123456", "  ", history, NOW);
    expect(s).toMatchObject({ name: "Anonymous", streak: 1, weekBreaks: 1, weekMinutes: 5, totalBreaks: 1 });
    expect(JSON.stringify(s)).not.toContain("category"); // no raw history leaks
  });
});

describe("leaderboard", () => {
  const you = snap({ uid: "you-000001", name: "You", weekMinutes: 30, streak: 2 });
  it("ranks by the chosen metric with shared ranks on ties", () => {
    const rows = buildLeaderboard(
      you,
      [snap({ uid: "a-000001", name: "Ann", weekMinutes: 50 }), snap({ uid: "b-000001", name: "Bo", weekMinutes: 30 }), snap({ uid: "c-000001", name: "Cy", weekMinutes: 0 })],
      "weekMinutes",
      NOW,
    );
    expect(rows.map((r) => [r.name, r.rank])).toEqual([["Ann", 1], ["You", 2], ["Bo", 2], ["Cy", 4]]);
  });
  it("works alone, drops a friend entry with your own uid, flags stale friends", () => {
    expect(buildLeaderboard(you, [], "streak", NOW)).toHaveLength(1);
    const old = snap({ uid: "old-00001", at: new Date(2026, 10, 1).toISOString() });
    const rows = buildLeaderboard(you, [snap({ uid: you.uid }), old], "streak", NOW);
    expect(rows).toHaveLength(2);
    expect(rows.find((r) => !r.isYou)!.stale).toBe(true);
    expect(isStale(snap(), NOW)).toBe(false);
  });
});

describe("shareText", () => {
  it("pluralises and omits a zero streak", () => {
    expect(shareText(snap({ weekBreaks: 1, weekMinutes: 5, streak: 0 }))).toBe(
      "This week on Stretch Desk: 1 movement break, 5 min moved.",
    );
    expect(shareText(snap())).toContain("12 movement breaks, 58 min moved and I'm on a 3-day streak");
  });
});
