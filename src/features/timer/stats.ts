import type { BreakRecord } from "./timerStore";

export interface Stats {
  currentStreak: number; // consecutive days (ending today or yesterday) with a completed break
  totalBreaks: number; // lifetime completed breaks
  totalMinutes: number; // lifetime minutes moved
  thisWeek: number; // completed breaks in the last 7 days
}

// Local-time day key, e.g. "2026-07-02". Streaks are a human, calendar concept,
// so we bucket by the user's local day rather than UTC.
function dayKey(d: Date): string {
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

export function computeStats(history: BreakRecord[], now = new Date()): Stats {
  const done = history.filter((h) => h.completed);

  const totalBreaks = done.length;
  const totalMinutes = done.reduce((sum, h) => sum + h.minutes, 0);

  const weekAgo = addDays(now, -7).getTime();
  const thisWeek = done.filter((h) => new Date(h.at).getTime() >= weekAgo).length;

  // Streak: walk backwards a day at a time from today while each day has ≥1
  // completed break. A gap today is forgiven if yesterday counts, so a streak
  // survives until a full day is actually missed.
  const days = new Set(done.map((h) => dayKey(new Date(h.at))));
  let currentStreak = 0;
  let cursor = new Date(now);
  if (!days.has(dayKey(cursor))) {
    cursor = addDays(cursor, -1); // today not logged yet — start from yesterday
  }
  while (days.has(dayKey(cursor))) {
    currentStreak += 1;
    cursor = addDays(cursor, -1);
  }

  return { currentStreak, totalBreaks, totalMinutes, thisWeek };
}
