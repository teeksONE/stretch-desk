import { Link } from "react-router-dom";
import { useTimer, formatTime } from "../features/timer/timerStore";
import { computeStats } from "../features/timer/stats";
import { CATEGORIES } from "../content/options";
import { isNative, isTauri } from "../platform";
import { GhostButton, PrimaryButton, ProgressRing } from "../components/ui";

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
        <div className="text-xs text-muted mt-2">
          {Math.round(workDuration / 60)}m work · {Math.round(breakDuration / 60)}m
          break
        </div>
      </ProgressRing>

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
          Notifications are off, so your break will only start while Stretch
          Desk is open. Turn them on in iPhone Settings → Notifications →
          Stretch Desk to be reminded.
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
    </div>
  );
}
