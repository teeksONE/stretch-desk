import { beforeEach, describe, expect, it } from "vitest";
import {
  AWAY_THRESHOLD_SECONDS,
  MOBILE_GRACE_SECONDS,
  resolveOverdue,
} from "../src/platform";
import { SPACE_OPTIONS, spaceOf } from "../src/content/options";
import {
  DEFAULT_PROFILE,
  formatTime,
  normalizeBreakResult,
  parseableOrNull,
  sanitizePersisted,
  useTimer,
} from "../src/features/timer/timerStore";

const T0 = 1_800_000_000_000;
const s = () => useTimer.getState();

beforeEach(() => {
  useTimer.setState({
    phase: "idle", endsAt: null, secondsRemaining: 0, warned: false,
    workDuration: 1500, breakDuration: 300, warningLeadTime: 10,
    autoStartNext: false, category: "stretch", history: [], friends: [],
  });
});

describe("work timer", () => {
  it("counts down against the wall clock", () => {
    s().start(T0);
    expect(s()).toMatchObject({ phase: "working", secondsRemaining: 1500 });
    s().tick(T0 + 1000);
    expect(s().secondsRemaining).toBe(1499);
    // A throttled background window that only ticks once a minute stays right.
    s().tick(T0 + 600_000);
    expect(s().secondsRemaining).toBe(900);
  });
  it("starts the break when the interval ends, even on a late tick", () => {
    s().start(T0);
    s().tick(T0 + 1500_000 + 4000);
    expect(s().phase).toBe("break");
  });
  it("desktop: restarts instead of ambushing the user after sleep", () => {
    expect(resolveOverdue(5, false)).toBe("break");
    expect(resolveOverdue(AWAY_THRESHOLD_SECONDS + 1, false)).toBe("restart");
    expect(resolveOverdue(86_400, false)).toBe("restart");
  });
  it("phone: honours a break the notification promised, within the hour", () => {
    expect(resolveOverdue(5, true)).toBe("break");
    expect(resolveOverdue(20 * 60, true)).toBe("break");
    expect(resolveOverdue(MOBILE_GRACE_SECONDS + 1, true)).toBe("idle");
    // The test environment is not the desktop shell, so the store takes the
    // phone path: back after 10 minutes → break; back after 3 hours → reset.
    s().start(T0);
    s().tick(T0 + 1500_000 + 600_000);
    expect(s().phase).toBe("break");
    s().endBreak(false);
    s().start(T0);
    s().tick(T0 + 1500_000 + 3 * 3600_000);
    expect(s()).toMatchObject({ phase: "idle", endsAt: null });
    expect(s().history).toHaveLength(1);
  });
  it("recovers if the clock jumps backwards", () => {
    s().start(T0);
    s().tick(T0 - 3_600_000);
    expect(s().secondsRemaining).toBe(1500);
    expect(s().phase).toBe("working");
  });
  it("fires the warning exactly once, including when the exact second is missed", () => {
    s().start(T0);
    s().tick(T0 + 1485_000);
    expect(s().warned).toBe(false);
    s().tick(T0 + 1493_000); // jumped past 10s-remaining straight to 7s
    expect(s().warned).toBe(true);
    s().tick(T0 + 1494_000);
    expect(s().warned).toBe(true);
    s().stop();
    s().start(T0);
    expect(s().warned).toBe(false); // re-armed for the next interval
  });
  it("never warns when warnings are off or longer than the interval allows", () => {
    useTimer.setState({ warningLeadTime: 0 });
    s().start(T0);
    s().tick(T0 + 1495_000);
    expect(s().warned).toBe(false);
  });
  it("ignores ticks when idle or on a break", () => {
    s().tick(T0);
    expect(s().phase).toBe("idle");
    s().startBreakNow();
    s().tick(T0 + 10_000_000);
    expect(s().phase).toBe("break");
  });
  it("applies a shortened work duration immediately", () => {
    s().start(T0);
    s().tick(T0 + 600_000);
    s().setWorkDuration(900, T0 + 600_000);
    expect(s()).toMatchObject({ phase: "working", secondsRemaining: 900, endsAt: T0 + 600_000 + 900_000 });
  });
  it("restarts the countdown when the interval is lengthened mid-countdown", () => {
    s().start(T0);
    s().setWorkDuration(23 * 60, T0 + 60_000);
    expect(s()).toMatchObject({ workDuration: 1380, secondsRemaining: 1380, endsAt: T0 + 60_000 + 1_380_000 });
  });
  it("accepts any whole minute and clamps to the picker ranges", () => {
    s().setWorkDuration(23 * 60);
    expect(s()).toMatchObject({ workDuration: 1380, phase: "idle" });
    s().setWorkDuration(10);
    expect(s().workDuration).toBe(60);
    s().setWorkDuration(99_999);
    expect(s().workDuration).toBe(180 * 60);
    s().setBreakDuration(0);
    expect(s().breakDuration).toBe(60);
    s().setBreakDuration(3 * 60 + 20);
    expect(s().breakDuration).toBe(180);
    s().setBreakDuration(1e9);
    expect(s().breakDuration).toBe(30 * 60);
    s().setBreakDuration(NaN);
    expect(s().breakDuration).toBe(60);
  });
});

describe("breaks", () => {
  it("logs a completed break with real time, areas and feeling", () => {
    s().startBreakNow();
    s().endBreak({ completed: true, activeSeconds: 185, areas: ["neck", "back"], feeling: 4 });
    expect(s().phase).toBe("idle");
    expect(s().history).toHaveLength(1);
    expect(s().history[0]).toMatchObject({ completed: true, seconds: 185, minutes: 3, areas: ["neck", "back"], feeling: 4, category: "stretch" });
  });
  it("is idempotent — a duplicate or stray event logs nothing", () => {
    s().endBreak(true);
    expect(s().history).toHaveLength(0);
    s().startBreakNow();
    s().endBreak(false);
    s().endBreak(true);
    expect(s().history).toHaveLength(1);
    expect(s().history[0].completed).toBe(false);
  });
  it("logs nothing when Stop interrupts a break", () => {
    s().startBreakNow();
    s().stop();
    s().endBreak(true);
    expect(s().history).toHaveLength(0);
  });
  it("can't start a work interval or a second break mid-break", () => {
    s().startBreakNow();
    s().start(T0);
    s().startBreakNow();
    expect(s().phase).toBe("break");
  });
  it("auto-starts the next interval when enabled", () => {
    useTimer.setState({ autoStartNext: true });
    s().startBreakNow();
    s().endBreak(true);
    expect(s().phase).toBe("working");
    expect(s().secondsRemaining).toBe(1500);
  });
  it("accepts the legacy boolean payload and falls back to the scheduled length", () => {
    s().startBreakNow();
    s().endBreak(true);
    expect(s().history[0]).toMatchObject({ completed: true, minutes: 5, seconds: 300 });
  });
  it("caps history", () => {
    const one = { at: new Date().toISOString(), category: "stretch" as const, minutes: 5, completed: true };
    useTimer.setState({ history: Array(2000).fill(one) });
    s().startBreakNow();
    s().endBreak(true);
    expect(s().history).toHaveLength(2000);
  });
});

describe("normalizeBreakResult", () => {
  it("validates an untrusted payload", () => {
    expect(normalizeBreakResult(false)).toEqual({ completed: false });
    expect(normalizeBreakResult(null)).toEqual({ completed: true });
    expect(normalizeBreakResult("nope")).toEqual({ completed: true });
    expect(
      normalizeBreakResult({ completed: false, activeSeconds: -50, areas: ["neck", "wings", 3], feeling: 7 }),
    ).toEqual({ completed: false, activeSeconds: 0, areas: ["neck"] });
    expect(normalizeBreakResult({ activeSeconds: 1e9, feeling: 2.5 })).toEqual({ completed: true, activeSeconds: 7200 });
    expect(normalizeBreakResult({ activeSeconds: NaN, areas: "neck" })).toEqual({ completed: true });
  });
});

describe("parseableOrNull", () => {
  it("treats unreadable saved data as nothing saved", () => {
    for (const bad of ["", null, undefined, "{", "{\"state\":", "undefined"]) expect(parseableOrNull(bad)).toBeNull();
    expect(parseableOrNull('{"state":{},"version":3}')).toBe('{"state":{},"version":3}');
  });
});

describe("sanitizePersisted", () => {
  it("returns nothing for garbage", () => {
    for (const g of [null, undefined, 3, "x"]) expect(sanitizePersisted(g)).toEqual({});
  });
  it("repairs the 20-second testing leftover", () => {
    expect(sanitizePersisted({ workDuration: 20, breakDuration: 5 })).toMatchObject({ workDuration: 1500, breakDuration: 300 });
    expect(sanitizePersisted({ workDuration: 2700 }).workDuration).toBe(2700);
  });
  it("keeps a pre-1.1 blob intact", () => {
    const old = {
      workDuration: 3600, breakDuration: 600, category: "move", warningLeadTime: 30,
      profile: { ...DEFAULT_PROFILE, skillLevel: "advanced", equipment: ["towel"], onboardingComplete: true },
      history: [{ at: "2026-07-02T10:00:00.000Z", category: "stretch", minutes: 5, completed: true }],
    };
    const out = sanitizePersisted(old);
    expect(out).toMatchObject(old);
    expect(out.uid).toBeUndefined(); // keeps the freshly generated one
  });
  it("never keeps floor work on for a seated-only profile", () => {
    const p = (workspace: string) => sanitizePersisted({ profile: { workspace, canLieDown: true } }).profile;
    expect(p("seated")).toMatchObject({ workspace: "seated", canLieDown: false });
    expect(p("standing-ok")).toMatchObject({ workspace: "standing-ok", canLieDown: true });
  });
  it("drops invalid values field by field", () => {
    const out = sanitizePersisted({
      category: "nap", warningLeadTime: -4, dailyGoal: 0.5, autoStartNext: "yes",
      profile: { skillLevel: "wizard", workspace: 7, areasOfFocus: ["neck", "tail"], equipment: ["towel", "towel", 9], canLieDown: "true" },
      history: [{ at: "garbage", category: "stretch", minutes: 5, completed: true }, { foo: 1 }, null, { at: "2026-07-02T10:00:00.000Z", category: "stretch", minutes: 5, completed: true }],
      friends: [{ uid: "x" }, "junk"], uid: "!!", displayName: "  Tee   K ",
    });
    expect(out.category).toBeUndefined();
    expect(out.warningLeadTime).toBeUndefined();
    expect(out.dailyGoal).toBeUndefined();
    expect(out.autoStartNext).toBeUndefined();
    expect(out.profile).toEqual({ areasOfFocus: ["neck"], skillLevel: "beginner", workspace: "standing-ok", canLieDown: false, equipment: ["towel"], onboardingComplete: false });
    expect(out.history).toHaveLength(1);
    expect(out.friends).toEqual([]);
    expect(out.uid).toBeUndefined();
    expect(out.displayName).toBe("Tee K");
  });
});

describe("friends", () => {
  const f = (uid: string, name: string) => ({ uid, name, streak: 1, weekBreaks: 1, weekMinutes: 1, totalBreaks: 1, totalMinutes: 1, at: new Date().toISOString() });
  it("upserts by uid and removes", () => {
    s().upsertFriend(f("a-000001", "Ann"));
    s().upsertFriend(f("b-000001", "Bo"));
    s().upsertFriend(f("a-000001", "Ann 2"));
    expect(s().friends.map((x) => x.name)).toEqual(["Ann 2", "Bo"]);
    s().removeFriend("a-000001");
    expect(s().friends.map((x) => x.name)).toEqual(["Bo"]);
  });
});

describe("formatTime", () => {
  it("formats and guards", () => {
    expect(formatTime(0)).toBe("00:00");
    expect(formatTime(1500)).toBe("25:00");
    expect(formatTime(5400)).toBe("90:00");
    expect(formatTime(-5)).toBe("00:00");
    expect(formatTime(NaN)).toBe("00:00");
    expect(formatTime(59.9)).toBe("00:59");
  });
});

describe("workout space options", () => {
  it("round-trips each option through the profile fields", () => {
    for (const o of SPACE_OPTIONS) expect(spaceOf(o)).toBe(o.id);
    expect(spaceOf(DEFAULT_PROFILE)).toBe("standing");
  });
});
