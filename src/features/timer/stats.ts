import type { UserBodyArea } from "../../content/library";
import type { Category } from "../../content/options";
import type { BreakRecord } from "./timerStore";

export interface Stats {
  currentStreak: number; // consecutive days (ending today or yesterday) with a completed break
  bestStreak: number; // longest run of consecutive days ever
  totalBreaks: number; // lifetime completed breaks
  totalMinutes: number; // lifetime minutes moved
  thisWeek: number; // completed breaks in the last 7 calendar days (incl. today)
  weekMinutes: number; // minutes moved in the last 7 calendar days
  today: number; // completed breaks today
}

export interface DayBucket {
  key: string; // local day, "2026-07-02"
  label: string; // "Mon"
  breaks: number;
  minutes: number;
  isToday: boolean;
}

// Local-time day key, e.g. "2026-07-02". Streaks are a human, calendar concept,
// so we bucket by the user's local day rather than UTC.
export function dayKey(d: Date): string {
  const y = d.getFullYear();
  const m = (d.getMonth() + 1).toString().padStart(2, "0");
  const day = d.getDate().toString().padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function addDays(d: Date, n: number): Date {
  const copy = new Date(d);
  copy.setDate(copy.getDate() + n);
  return copy;
}

// Minutes actually spent on a break. Records since v1.1 carry the real elapsed
// `seconds`; older ones only have the scheduled length in `minutes`.
export function recordMinutes(r: BreakRecord): number {
  const m = typeof r.seconds === "number" ? r.seconds / 60 : r.minutes;
  return Number.isFinite(m) && m > 0 ? m : 0;
}

// Completed breaks with a parseable timestamp, each tagged with its local day.
function completedByDay(history: BreakRecord[]) {
  const out: { record: BreakRecord; day: string }[] = [];
  for (const record of history) {
    if (!record.completed) continue;
    const t = new Date(record.at);
    if (Number.isNaN(t.getTime())) continue;
    out.push({ record, day: dayKey(t) });
  }
  return out;
}

function lastSevenDayKeys(now: Date): string[] {
  return Array.from({ length: 7 }, (_, i) => dayKey(addDays(now, i - 6)));
}

export function computeStats(history: BreakRecord[], now = new Date()): Stats {
  const done = completedByDay(history);
  const week = new Set(lastSevenDayKeys(now));
  const todayKey = dayKey(now);

  let totalMinutes = 0;
  let weekMinutes = 0;
  let thisWeek = 0;
  let today = 0;
  for (const { record, day } of done) {
    const m = recordMinutes(record);
    totalMinutes += m;
    if (week.has(day)) {
      thisWeek += 1;
      weekMinutes += m;
    }
    if (day === todayKey) today += 1;
  }

  // Streak: walk backwards a day at a time from today while each day has ≥1
  // completed break. A gap today is forgiven if yesterday counts, so a streak
  // survives until a full day is actually missed.
  const days = new Set(done.map((d) => d.day));
  let currentStreak = 0;
  let cursor = new Date(now);
  if (!days.has(dayKey(cursor))) cursor = addDays(cursor, -1);
  while (days.has(dayKey(cursor))) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
  }

  // Best streak: longest run of consecutive calendar days.
  let bestStreak = 0;
  let run = 0;
  let prev: Date | null = null;
  for (const key of [...days].sort()) {
    const [y, m, d] = key.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    run = prev && dayKey(addDays(prev, 1)) === key ? run + 1 : 1;
    bestStreak = Math.max(bestStreak, run);
    prev = date;
  }

  return {
    currentStreak,
    bestStreak: Math.max(bestStreak, currentStreak),
    totalBreaks: done.length,
    totalMinutes: Math.round(totalMinutes),
    thisWeek,
    weekMinutes: Math.round(weekMinutes),
    today,
  };
}

// One bucket per day for the last 7 calendar days, oldest first.
export function weekSeries(history: BreakRecord[], now = new Date()): DayBucket[] {
  const todayKey = dayKey(now);
  const buckets = new Map<string, DayBucket>();
  for (let i = 6; i >= 0; i--) {
    const d = addDays(now, -i);
    const key = dayKey(d);
    buckets.set(key, {
      key,
      label: d.toLocaleDateString(undefined, { weekday: "short" }),
      breaks: 0,
      minutes: 0,
      isToday: key === todayKey,
    });
  }
  for (const { record, day } of completedByDay(history)) {
    const b = buckets.get(day);
    if (!b) continue;
    b.breaks += 1;
    b.minutes += recordMinutes(record);
  }
  return [...buckets.values()].map((b) => ({
    ...b,
    minutes: Math.round(b.minutes),
  }));
}

// How many completed breaks in the last 7 days touched each body area.
export function areaCoverage(
  history: BreakRecord[],
  now = new Date(),
): Record<UserBodyArea, number> {
  const out: Record<UserBodyArea, number> = {
    neck: 0,
    shoulders: 0,
    chest: 0,
    back: 0,
    arms: 0,
    hips: 0,
    legs: 0,
  };
  const week = new Set(lastSevenDayKeys(now));
  for (const { record, day } of completedByDay(history)) {
    if (!week.has(day)) continue;
    for (const a of new Set(record.areas ?? [])) {
      if (a in out) out[a] += 1;
    }
  }
  return out;
}

export function categorySplit(
  history: BreakRecord[],
  now = new Date(),
): Record<Category, number> {
  const out: Record<Category, number> = {
    stretch: 0,
    strength: 0,
    move: 0,
    meditate: 0,
  };
  const week = new Set(lastSevenDayKeys(now));
  for (const { record, day } of completedByDay(history)) {
    if (week.has(day) && record.category in out) out[record.category] += 1;
  }
  return out;
}

export interface FeelingTrend {
  average: number | null; // mean check-in (1–5) over the last 7 days
  previous: number | null; // mean over the 7 days before that
  count: number; // check-ins in the last 7 days
}

// Average post-break check-in for this week vs the week before.
export function feelingTrend(
  history: BreakRecord[],
  now = new Date(),
): FeelingTrend {
  const thisWeek = new Set(lastSevenDayKeys(now));
  const lastWeek = new Set(lastSevenDayKeys(addDays(now, -7)));
  const cur: number[] = [];
  const prev: number[] = [];
  for (const { record, day } of completedByDay(history)) {
    const f = record.feeling;
    if (typeof f !== "number" || f < 1 || f > 5) continue;
    if (thisWeek.has(day)) cur.push(f);
    else if (lastWeek.has(day)) prev.push(f);
  }
  const mean = (xs: number[]) =>
    xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
  return { average: mean(cur), previous: mean(prev), count: cur.length };
}

export function formatMinutes(total: number): string {
  const t = Math.max(0, Math.round(total));
  if (t < 60) return `${t}m`;
  const h = Math.floor(t / 60);
  const m = t % 60;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}
