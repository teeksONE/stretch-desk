import { create } from "zustand";
import { persist, createJSONStorage, type StateStorage } from "zustand/middleware";
import {
  isNative,
  nativeStorage,
  platform,
  resolveOverdue,
} from "../../platform";
import { playChime } from "./chime";
import type { SkillLevel, UserBodyArea } from "../../content/library";
import {
  CATEGORY_IDS,
  USER_AREAS,
  categoryInfo,
  type Category,
  type Workspace,
} from "../../content/options";
import { cleanName, type Snapshot } from "../social/share";

export type { Category, Workspace };
export type Phase = "idle" | "working" | "break";

// One entry per break the user reached. `completed` is true when they saw it
// through (Done), false when they Skipped. Skipped breaks are kept for honesty
// but don't count toward streaks or minutes moved.
export interface BreakRecord {
  at: string; // ISO timestamp
  category: Category;
  minutes: number; // minutes credited (pre-1.1 records: the scheduled length)
  completed: boolean;
  seconds?: number; // time actually spent in the break
  areas?: UserBodyArea[]; // body areas the routine worked
  feeling?: number; // post-break check-in, 1 (sore) – 5 (great)
}

// What the break screen reports back when it closes.
export interface BreakResult {
  completed: boolean;
  activeSeconds?: number;
  areas?: UserBodyArea[];
  feeling?: number;
}

export interface Profile {
  areasOfFocus: UserBodyArea[];
  skillLevel: SkillLevel;
  workspace: Workspace;
  canLieDown: boolean;
  equipment: string[];
  onboardingComplete: boolean;
}

export const DEFAULT_PROFILE: Profile = {
  areasOfFocus: [],
  skillLevel: "beginner",
  workspace: "standing-ok",
  canLieDown: false,
  equipment: [],
  onboardingComplete: false,
};

export const DEFAULT_WORK_SECONDS = 25 * 60;
export const DEFAULT_BREAK_SECONDS = 5 * 60;
// What the duration pickers offer, in minutes.
export const WORK_MINUTES = { min: 1, max: 180 };
export const BREAK_MINUTES = { min: 1, max: 30 };
const clampMinutes = (seconds: number, r: { min: number; max: number }) =>
  Number.isFinite(seconds)
    ? Math.min(r.max, Math.max(r.min, Math.round(seconds / 60))) * 60
    : r.min * 60;
const MAX_HISTORY = 2000;
const MAX_FRIENDS = 50;
const MAX_BREAK_SECONDS = 2 * 60 * 60;

const SKILLS: SkillLevel[] = ["beginner", "intermediate", "advanced", "pro"];

interface TimerState {
  phase: Phase;
  endsAt: number | null; // wall-clock ms when the current work interval ends
  secondsRemaining: number;
  warned: boolean; // pre-break warning already shown this interval
  // iOS only: notifications are off, so breaks can't reach a backgrounded app.
  remindersBlocked: boolean;

  workDuration: number;
  breakDuration: number;
  category: Category;
  warningLeadTime: number;
  autoStartNext: boolean;
  dailyGoal: number;
  profile: Profile;
  history: BreakRecord[];

  // Friends / sharing
  uid: string;
  displayName: string;
  friends: Snapshot[];

  setWorkDuration: (s: number, now?: number) => void;
  setBreakDuration: (s: number) => void;
  setCategory: (c: Category) => void;
  setWarningLeadTime: (s: number) => void;
  setAutoStartNext: (on: boolean) => void;
  setDailyGoal: (n: number) => void;

  updateProfile: (patch: Partial<Profile>) => void;

  setDisplayName: (name: string) => void;
  upsertFriend: (s: Snapshot) => void;
  removeFriend: (uid: string) => void;
  clearHistory: () => void;

  start: (now?: number) => void;
  stop: () => void;
  startBreakNow: () => void;
  endBreak: (result?: unknown) => void;
  tick: (now?: number) => void;
}

function newUid(): string {
  const c = globalThis.crypto;
  if (c?.randomUUID) return c.randomUUID();
  return `u-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

// Break results cross a window boundary as an event payload, so treat them as
// untrusted: accept the legacy bare boolean, and validate every field.
export function normalizeBreakResult(payload: unknown): BreakResult {
  if (typeof payload === "boolean") return { completed: payload };
  if (!payload || typeof payload !== "object") return { completed: true };
  const p = payload as Record<string, unknown>;
  const out: BreakResult = { completed: p.completed !== false };
  if (typeof p.activeSeconds === "number" && Number.isFinite(p.activeSeconds)) {
    out.activeSeconds = Math.min(
      MAX_BREAK_SECONDS,
      Math.max(0, Math.round(p.activeSeconds)),
    );
  }
  if (Array.isArray(p.areas)) {
    out.areas = USER_AREAS.filter((a) => (p.areas as unknown[]).includes(a));
  }
  if (
    typeof p.feeling === "number" &&
    Number.isInteger(p.feeling) &&
    p.feeling >= 1 &&
    p.feeling <= 5
  ) {
    out.feeling = p.feeling;
  }
  return out;
}

const duration = (v: unknown, fallback: number): number =>
  typeof v === "number" && Number.isFinite(v) && v >= 60 && v <= 8 * 3600
    ? Math.round(v)
    : fallback;

// Repair whatever is in localStorage into a valid settings object. Runs on
// every launch, so a hand-edited, truncated, or older-version blob can never
// put the app into a state the UI can't represent.
export function sanitizePersisted(
  persisted: unknown,
): Partial<TimerState> {
  if (!persisted || typeof persisted !== "object") return {};
  const p = persisted as Record<string, unknown>;
  const out: Partial<TimerState> = {};

  // Sub-minute durations are a leftover 20-second testing default that some
  // v0.4.x testers still have persisted; `duration` resets those too.
  out.workDuration = duration(p.workDuration, DEFAULT_WORK_SECONDS);
  out.breakDuration = duration(p.breakDuration, DEFAULT_BREAK_SECONDS);
  if (CATEGORY_IDS.includes(p.category as Category))
    out.category = p.category as Category;
  if (
    typeof p.warningLeadTime === "number" &&
    p.warningLeadTime >= 0 &&
    p.warningLeadTime <= 300
  )
    out.warningLeadTime = Math.round(p.warningLeadTime);
  if (typeof p.autoStartNext === "boolean") out.autoStartNext = p.autoStartNext;
  if (
    typeof p.dailyGoal === "number" &&
    Number.isInteger(p.dailyGoal) &&
    p.dailyGoal >= 1 &&
    p.dailyGoal <= 24
  )
    out.dailyGoal = p.dailyGoal;

  if (p.profile && typeof p.profile === "object") {
    const r = p.profile as Record<string, unknown>;
    out.profile = {
      areasOfFocus: Array.isArray(r.areasOfFocus)
        ? USER_AREAS.filter((a) => (r.areasOfFocus as unknown[]).includes(a))
        : [],
      skillLevel: SKILLS.includes(r.skillLevel as SkillLevel)
        ? (r.skillLevel as SkillLevel)
        : DEFAULT_PROFILE.skillLevel,
      workspace: r.workspace === "seated" ? "seated" : "standing-ok",
      // "Seated only" and floor work are mutually exclusive in the UI.
      canLieDown: r.canLieDown === true && r.workspace !== "seated",
      equipment: Array.isArray(r.equipment)
        ? [...new Set(r.equipment.filter((e) => typeof e === "string"))]
        : [],
      onboardingComplete: r.onboardingComplete === true,
    };
  }

  if (Array.isArray(p.history)) {
    out.history = (p.history as unknown[])
      .filter((h): h is BreakRecord => {
        if (!h || typeof h !== "object") return false;
        const r = h as Record<string, unknown>;
        return (
          typeof r.at === "string" &&
          !Number.isNaN(Date.parse(r.at)) &&
          CATEGORY_IDS.includes(r.category as Category) &&
          typeof r.minutes === "number" &&
          Number.isFinite(r.minutes) &&
          typeof r.completed === "boolean"
        );
      })
      .slice(-MAX_HISTORY);
  }

  if (typeof p.uid === "string" && /^[\w-]{6,64}$/.test(p.uid)) out.uid = p.uid;
  if (typeof p.displayName === "string")
    out.displayName = cleanName(p.displayName);
  if (Array.isArray(p.friends)) {
    out.friends = (p.friends as unknown[])
      .filter(
        (f): f is Snapshot =>
          !!f &&
          typeof f === "object" &&
          typeof (f as Snapshot).uid === "string" &&
          typeof (f as Snapshot).name === "string" &&
          !Number.isNaN(Date.parse((f as Snapshot).at)) &&
          (["streak", "weekBreaks", "weekMinutes", "totalBreaks", "totalMinutes"] as const).every(
            (k) => Number.isFinite((f as Snapshot)[k]),
          ),
      )
      .slice(0, MAX_FRIENDS);
  }
  return out;
}

// A saved blob that isn't valid JSON (truncated write, empty string) would make
// the persist layer throw during startup and the app would never finish
// loading. Treat it as "nothing saved" so the app starts fresh instead.
export function parseableOrNull(value: string | null | undefined): string | null {
  if (!value) return null;
  try {
    JSON.parse(value);
    return value;
  } catch {
    return null;
  }
}

function guarded(storage: StateStorage): StateStorage {
  return {
    ...storage,
    getItem: async (key) => {
      try {
        return parseableOrNull(await storage.getItem(key));
      } catch {
        return null;
      }
    },
  };
}

// localStorage can be missing (tests, some embedded webviews) or throw
// (Safari private mode, quota). Fall back to memory so the app still runs.
function safeStorage(): StateStorage {
  const memory = new Map<string, string>();
  const ls = (): Storage | null => {
    try {
      return typeof localStorage === "undefined" ? null : localStorage;
    } catch {
      return null;
    }
  };
  return {
    getItem: (k) => {
      try {
        return parseableOrNull(ls()?.getItem(k)) ?? memory.get(k) ?? null;
      } catch {
        return memory.get(k) ?? null;
      }
    },
    setItem: (k, v) => {
      memory.set(k, v);
      try {
        ls()?.setItem(k, v);
      } catch {
        // quota / private mode — the in-memory copy keeps this session working
      }
    },
    removeItem: (k) => {
      memory.delete(k);
      try {
        ls()?.removeItem(k);
      } catch {
        // ignore
      }
    },
  };
}

export const useTimer = create<TimerState>()(
  persist(
    (set, get) => {
      const beginBreak = () => {
        const { category, breakDuration } = get();
        set({ phase: "break", endsAt: null, secondsRemaining: 0, warned: false });
        platform.cancelBreakReminder();
        platform.showBreak(category, breakDuration);
      };
      const goIdle = () => {
        set({ phase: "idle", endsAt: null, secondsRemaining: 0, warned: false });
        platform.cancelBreakReminder();
      };

      return {
        phase: "idle",
        endsAt: null,
        secondsRemaining: 0,
        warned: false,
        remindersBlocked: false,

        workDuration: DEFAULT_WORK_SECONDS,
        breakDuration: DEFAULT_BREAK_SECONDS,
        category: "stretch",
        warningLeadTime: 10,
        autoStartNext: false,
        dailyGoal: 4,
        profile: DEFAULT_PROFILE,
        history: [],

        uid: newUid(),
        displayName: "",
        friends: [],

        // Changing the interval mid-countdown restarts it at the new length,
        // which also moves the scheduled reminder.
        setWorkDuration: (s, now) => {
          const workDuration = clampMinutes(s, WORK_MINUTES);
          if (workDuration === get().workDuration) return;
          set({ workDuration });
          if (get().phase === "working") get().start(now);
        },
        setBreakDuration: (s) =>
          set({ breakDuration: clampMinutes(s, BREAK_MINUTES) }),
        setCategory: (c) => set({ category: c }),
        setWarningLeadTime: (s) => set({ warningLeadTime: s }),
        setAutoStartNext: (on) => set({ autoStartNext: on }),
        setDailyGoal: (n) => set({ dailyGoal: n }),

        updateProfile: (patch) =>
          set((s) => ({ profile: { ...s.profile, ...patch } })),

        setDisplayName: (name) => set({ displayName: cleanName(name) }),
        upsertFriend: (snap) =>
          set((s) => ({
            friends: [snap, ...s.friends.filter((f) => f.uid !== snap.uid)].slice(
              0,
              MAX_FRIENDS,
            ),
          })),
        removeFriend: (uid) =>
          set((s) => ({ friends: s.friends.filter((f) => f.uid !== uid) })),
        clearHistory: () => set({ history: [] }),

        start: (now = Date.now()) => {
          const { workDuration, phase, category } = get();
          if (phase === "break") return; // a break is on screen — finish it first
          const endsAt = now + workDuration * 1000;
          set({
            phase: "working",
            endsAt,
            secondsRemaining: workDuration,
            warned: false,
          });
          platform
            .scheduleBreakReminder(endsAt, categoryInfo(category).label)
            .then((granted) => set({ remindersBlocked: !granted }));
        },

        stop: () => {
          goIdle();
          platform.dismissBreak();
        },

        // "Break now" — take a break on demand without waiting for the timer.
        startBreakNow: () => {
          if (get().phase === "break") return;
          beginBreak();
        },

        // Called when the break screen closes (Done or Skip). Only logs while
        // actually in the break phase — that makes it idempotent if the event
        // is delivered twice, and prevents phantom records if it arrives after
        // Stop or after the main webview reloaded (phase is not persisted).
        endBreak: (payload = true) => {
          const { phase, category, breakDuration, autoStartNext } = get();
          if (phase !== "break") return;
          const result = normalizeBreakResult(payload);
          const seconds = result.activeSeconds ?? breakDuration;
          const record: BreakRecord = {
            at: new Date().toISOString(),
            category,
            minutes: Math.round(seconds / 60),
            seconds,
            completed: result.completed,
          };
          if (result.areas?.length) record.areas = result.areas;
          if (result.feeling) record.feeling = result.feeling;
          set((s) => ({
            phase: "idle",
            endsAt: null,
            secondsRemaining: 0,
            warned: false,
            // Cap history so localStorage can't grow without bound.
            history: [...s.history, record].slice(-MAX_HISTORY),
          }));
          if (autoStartNext) get().start();
        },

        // Driven by a 1s interval, but all arithmetic is against the wall
        // clock: intervals are throttled in hidden windows and stop entirely
        // while the machine sleeps, so counting ticks drifts badly.
        tick: (now = Date.now()) => {
          const { phase, endsAt, warningLeadTime, warned, workDuration } = get();
          if (phase !== "working" || endsAt === null) return;

          const remaining = Math.ceil((endsAt - now) / 1000);
          if (remaining <= 0) {
            const policy = resolveOverdue(
              (now - endsAt) / 1000,
              platform.isMobileLike,
            );
            if (policy === "break") beginBreak();
            else if (policy === "idle") goIdle();
            else {
              platform.closeWarning();
              get().start(now);
            }
            return;
          }
          // The system clock moved backwards (manual change, timezone sync):
          // never show more time than a full interval.
          if (remaining > workDuration) {
            get().start(now);
            return;
          }

          set({ secondsRemaining: remaining });
          if (!warned && warningLeadTime > 0 && remaining <= warningLeadTime) {
            set({ warned: true });
            // Skip the pill if we only just caught the tail end (late tick).
            if (remaining >= 3) {
              playChime();
              platform.showWarning(remaining);
            }
          }
        },
      };
    },
    {
      name: "stretch-desk:timer-v1",
      version: 3,
      // Web/desktop storage stays synchronous (the desktop break window reads
      // the profile at mount); the native one is async and guarded.
      storage: createJSONStorage(() => (isNative ? guarded(nativeStorage) : safeStorage())),
      migrate: (persisted) => persisted as Partial<TimerState>,
      merge: (persisted, current) => ({
        ...current,
        ...sanitizePersisted(persisted),
      }),
      // Only persist user-facing settings and data. phase/endsAt are
      // session-scoped — resuming a break that "fired" hours ago is wrong.
      partialize: (state) => ({
        workDuration: state.workDuration,
        breakDuration: state.breakDuration,
        category: state.category,
        warningLeadTime: state.warningLeadTime,
        autoStartNext: state.autoStartNext,
        dailyGoal: state.dailyGoal,
        profile: state.profile,
        history: state.history,
        uid: state.uid,
        displayName: state.displayName,
        friends: state.friends,
      }),
    },
  ),
);

export function formatTime(total: number): string {
  const t = Number.isFinite(total) ? Math.max(0, Math.floor(total)) : 0;
  const m = Math.floor(t / 60)
    .toString()
    .padStart(2, "0");
  const s = (t % 60).toString().padStart(2, "0");
  return `${m}:${s}`;
}
