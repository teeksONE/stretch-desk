import { useState } from "react";
import { Link } from "react-router-dom";
import {
  BREAK_MINUTES,
  WORK_MINUTES,
  formatTime,
  useTimer,
} from "../features/timer/timerStore";
import { computeStats } from "../features/timer/stats";
import { CATEGORIES } from "../content/options";
import { isNative, isTauri } from "../platform";
import { GhostButton, PrimaryButton, ProgressRing } from "../components/ui";
import { DurationSheet } from "../components/DurationSheet";

export default function Timer() {
  const phase = useTimer((s) => s.phase);
  const secondsRemaining = useTimer((s) => s.secondsRemaining);
  const workDuration = useTimer((s) => s.workDuration);
  const breakDuration = useTimer((s) => s.breakDuration);
  const warningLeadTime = useTimer((s) => s.warningLeadTime);
  const category = useTimer((s) => s.category);
  const dailyGoal = useTimer((s) => s.dailyGoal);
  const history = useTimer((s) => s.history);
  const setCategory = useTimer((s) => s.setCategory);
  const setWorkDuration = useTimer((s) => s.setWorkDuration);
  const setBreakDuration = useTimer((s) => s.setBreakDuration);
  const [editing, setEditing] = useState<"work" | "break" | null>(null);
  const start = useTimer((s) => s.start);
  const stop = useTimer((s) => s.stop);
  const startBreakNow = useTimer((s) => s.startBreakNow);
  const remindersBlocked = useTimer((s) => s.remindersBlocked);

  const stats = computeStats(history);
  const working = phase === "working";
  const display = working ? formatTime(secondsRemaining) : formatTime(workDuration);
  const label = phase === "idle" ? "Ready" : working ? "Next break in" : "On a break";
  const progress = working ? 1 - secondsRemaining / workDuration : 0;
  // On the web there's no floating pill window, so warn in-page instead.
  const showBanner =
    !isTauri && working && warningLeadTime > 0 && secondsRemaining <= warningLeadTime;

  return (
    <div className="min-h-full flex flex-col items-center justify-center px-5 py-6 gap-6 animate-fade-up">
      {showBanner && (
        <div
          role="status"
          className="px-4 py-2 rounded-full bg-accent/15 border border-accent text-sm"
        >
          ⏰ Break in {secondsRemaining}s — finish your thought
        </div>
      )}

      <ProgressRing progress={progress} size={232} stroke={10}>
        <div className="text-[11px] uppercase tracking-widest text-muted mb-1">
          {label}
        </div>
        <div className="text-6xl font-mono tabular-nums">{display}</div>
      </ProgressRing>

      <div className="flex gap-2 -mt-2">
        {(
          [
            ["work", "Work", workDuration],
            ["break", "Break", breakDuration],
          ] as const
        ).map(([id, name, seconds]) => (
          <button
            key={id}
            onClick={() => setEditing(id)}
            disabled={phase === "break"}
            aria-label={`${name} duration: ${Math.round(seconds / 60)} minutes. Tap to change.`}
            className="flex items-baseline gap-1.5 px-4 py-2.5 rounded-full border border-border bg-surface text-sm transition hover:border-muted/60 active:scale-[0.98] disabled:opacity-40"
          >
            <span className="text-muted">{name}</span>
            <span className="font-medium tabular-nums">
              {Math.round(seconds / 60)}m
            </span>
            <span className="text-muted text-xs" aria-hidden>
              ▾
            </span>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full max-w-xl">
        {CATEGORIES.map((c) => {
          const active = category === c.id;
          return (
            <button
              key={c.id}
              onClick={() => setCategory(c.id)}
              aria-pressed={active}
              className={`flex flex-col items-center gap-0.5 px-3 py-3 rounded-2xl border transition ${
                active
                  ? "bg-accent/15 border-accent text-text"
                  : "bg-surface border-border text-muted hover:text-text hover:border-muted/60"
              }`}
            >
              <span className="text-2xl">{c.emoji}</span>
              <span className="text-sm font-medium text-text">{c.label}</span>
              <span className="text-[11px] text-muted">{c.blurb}</span>
            </button>
          );
        })}
      </div>

      <div className="flex gap-3">
        {phase === "idle" ? (
          <PrimaryButton onClick={() => start()} className="px-10">
            Start
          </PrimaryButton>
        ) : (
          <GhostButton onClick={stop} className="px-8">
            Stop
          </GhostButton>
        )}
        {phase !== "break" && (
          <GhostButton onClick={startBreakNow}>Break now</GhostButton>
        )}
      </div>

      {isNative && working && remindersBlocked && (
        <p className="max-w-xs text-center text-xs text-muted leading-relaxed">
          Notifications are off, so your break will only start while
          StrongDesk is open. Turn them on in iPhone Settings → Notifications →
          StrongDesk to be reminded.
        </p>
      )}

      <Link
        to="/progress"
        className="flex items-center gap-3 text-xs text-muted hover:text-text transition"
      >
        <span className="flex gap-1" aria-hidden>
          {Array.from({ length: dailyGoal }).map((_, i) => (
            <span
              key={i}
              className={`h-2 w-2 rounded-full ${
                i < stats.today ? "bg-good" : "bg-raised"
              }`}
            />
          ))}
        </span>
        <span>
          {stats.today} of {dailyGoal} breaks today
          {stats.currentStreak > 0 && ` · 🔥 ${stats.currentStreak}-day streak`}
        </span>
      </Link>

      {editing === "work" && (
        <DurationSheet
          title="Work interval"
          hint={
            working
              ? "How long you work before a break. Changing it restarts the current countdown."
              : "How long you work before a break."
          }
          minutes={workDuration / 60}
          {...WORK_MINUTES}
          onSave={(m) => setWorkDuration(m * 60)}
          onClose={() => setEditing(null)}
        />
      )}
      {editing === "break" && (
        <DurationSheet
          title="Break length"
          hint="How long each guided routine runs."
          minutes={breakDuration / 60}
          {...BREAK_MINUTES}
          onSave={(m) => setBreakDuration(m * 60)}
          onClose={() => setEditing(null)}
        />
      )}
    </div>
  );
}
