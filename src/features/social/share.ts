// Friend comparison without a backend.
//
// A "share code" is a compact, self-contained snapshot of someone's headline
// numbers (display name + aggregate stats — never the raw break history or
// profile). Friends swap codes however they like (chat, email) and paste them
// into the Friends tab to build a leaderboard. When cloud sync lands, the same
// Snapshot shape becomes the payload a server hands out, and the leaderboard
// UI doesn't change.
import type { BreakRecord } from "../timer/timerStore";
import { computeStats } from "../timer/stats";

export interface Snapshot {
  uid: string;
  name: string;
  streak: number; // current day streak
  weekBreaks: number; // completed breaks in the last 7 days
  weekMinutes: number; // minutes moved in the last 7 days
  totalBreaks: number;
  totalMinutes: number;
  at: string; // ISO timestamp the snapshot was taken
}

export const SHARE_PREFIX = "SD1-";
export const MAX_NAME_LENGTH = 24;
// A snapshot's "last 7 days" numbers stop being comparable after a week.
export const STALE_AFTER_DAYS = 7;

export function cleanName(raw: string): string {
  // Collapse whitespace, strip control characters, cap the length.
  return Array.from(raw.replace(/[\u0000-\u001f\u007f]/g, "").replace(/\s+/g, " ").trim())
    .slice(0, MAX_NAME_LENGTH)
    .join("");
}

export function buildSnapshot(
  uid: string,
  name: string,
  history: BreakRecord[],
  now = new Date(),
): Snapshot {
  const s = computeStats(history, now);
  return {
    uid,
    name: cleanName(name) || "Anonymous",
    streak: s.currentStreak,
    weekBreaks: s.thisWeek,
    weekMinutes: s.weekMinutes,
    totalBreaks: s.totalBreaks,
    totalMinutes: s.totalMinutes,
    at: now.toISOString(),
  };
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(code: string): string {
  const b64 = code.replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
}

export function encodeSnapshot(s: Snapshot): string {
  // Positional array keeps codes short enough to paste comfortably.
  return (
    SHARE_PREFIX +
    toBase64Url(
      JSON.stringify([
        s.uid,
        s.name,
        s.streak,
        s.weekBreaks,
        s.weekMinutes,
        s.totalBreaks,
        s.totalMinutes,
        s.at,
      ]),
    )
  );
}

function count(v: unknown, max: number): number | null {
  if (typeof v !== "number" || !Number.isFinite(v) || v < 0) return null;
  return Math.min(max, Math.round(v));
}

export type DecodeResult =
  | { ok: true; snapshot: Snapshot }
  | { ok: false; error: string };

// Share codes are untrusted input (pasted from anywhere), so every field is
// validated and clamped before it can reach the store.
export function decodeSnapshot(input: string): DecodeResult {
  const bad = (error: string): DecodeResult => ({ ok: false, error });
  const code = input.replace(/\s+/g, "");
  if (!code) return bad("Paste a share code first.");
  if (!code.startsWith(SHARE_PREFIX))
    return bad("That doesn't look like a Stretch Desk share code.");
  if (code.length > 600) return bad("That code is too long to be valid.");

  let raw: unknown;
  try {
    raw = JSON.parse(fromBase64Url(code.slice(SHARE_PREFIX.length)));
  } catch {
    return bad("That code is damaged — ask your friend to copy it again.");
  }
  if (!Array.isArray(raw) || raw.length < 8)
    return bad("That code is damaged — ask your friend to copy it again.");

  const [uid, name, streak, weekBreaks, weekMinutes, totalBreaks, totalMinutes, at] =
    raw as unknown[];
  const numbers = [
    count(streak, 100_000),
    count(weekBreaks, 10_000),
    count(weekMinutes, 7 * 24 * 60),
    count(totalBreaks, 10_000_000),
    count(totalMinutes, 100_000_000),
  ];
  const time = typeof at === "string" ? Date.parse(at) : NaN;
  const cleaned = typeof name === "string" ? cleanName(name) : "";
  if (
    typeof uid !== "string" ||
    !/^[\w-]{6,64}$/.test(uid) ||
    !cleaned ||
    numbers.some((n) => n === null) ||
    Number.isNaN(time)
  ) {
    return bad("That code is damaged — ask your friend to copy it again.");
  }
  const [st, wb, wm, tb, tm] = numbers as number[];
  return {
    ok: true,
    snapshot: {
      uid,
      name: cleaned,
      streak: st,
      weekBreaks: wb,
      weekMinutes: wm,
      totalBreaks: tb,
      totalMinutes: tm,
      at: new Date(time).toISOString(),
    },
  };
}

export function isStale(s: Snapshot, now = new Date()): boolean {
  return now.getTime() - Date.parse(s.at) > STALE_AFTER_DAYS * 86_400_000;
}

export type Metric = "weekMinutes" | "weekBreaks" | "streak";

export interface LeaderboardRow extends Snapshot {
  isYou: boolean;
  stale: boolean;
  rank: number;
}

// Rank you + friends on one metric. Ties share a rank; you win ties in the
// ordering only so your row doesn't jump around.
export function buildLeaderboard(
  you: Snapshot,
  friends: Snapshot[],
  metric: Metric,
  now = new Date(),
): LeaderboardRow[] {
  const rows = [
    { ...you, isYou: true, stale: false },
    ...friends
      .filter((f) => f.uid !== you.uid)
      .map((f) => ({ ...f, isYou: false, stale: isStale(f, now) })),
  ].sort(
    (a, b) =>
      b[metric] - a[metric] ||
      Number(b.isYou) - Number(a.isYou) ||
      a.name.localeCompare(b.name),
  );
  let rank = 0;
  return rows.map((row, i) => {
    if (i === 0 || row[metric] !== rows[i - 1][metric]) rank = i + 1;
    return { ...row, rank };
  });
}

export function shareText(s: Snapshot): string {
  const streak =
    s.streak > 0 ? ` and I'm on a ${s.streak}-day streak` : "";
  return (
    `This week on Stretch Desk: ${s.weekBreaks} movement break` +
    `${s.weekBreaks === 1 ? "" : "s"}, ${s.weekMinutes} min moved${streak}.`
  );
}
