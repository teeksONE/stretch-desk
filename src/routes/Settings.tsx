import { useEffect, useState } from "react";
import { enable, disable, isEnabled } from "@tauri-apps/plugin-autostart";
import {
  BREAK_MINUTES,
  WORK_MINUTES,
  useTimer,
} from "../features/timer/timerStore";
import { APP_VERSION } from "../version";
import { isTauri } from "../platform";
import { Chip, Page, Section } from "../components/ui";
import { DurationSheet } from "../components/DurationSheet";

const WORK_OPTIONS = [15, 25, 45, 60, 90];
const BREAK_OPTIONS = [5, 7, 10, 15];
const GOAL_OPTIONS = [2, 4, 6, 8];
const WARNING_OPTIONS: { label: string; seconds: number }[] = [
  { label: "Off", seconds: 0 },
  { label: "5s", seconds: 5 },
  { label: "10s", seconds: 10 },
  { label: "30s", seconds: 30 },
];

export default function Settings() {
  const workDuration = useTimer((s) => s.workDuration);
  const breakDuration = useTimer((s) => s.breakDuration);
  const warningLeadTime = useTimer((s) => s.warningLeadTime);
  const autoStartNext = useTimer((s) => s.autoStartNext);
  const dailyGoal = useTimer((s) => s.dailyGoal);
  const historyCount = useTimer((s) => s.history.length);
  const setWorkDuration = useTimer((s) => s.setWorkDuration);
  const setBreakDuration = useTimer((s) => s.setBreakDuration);
  const setWarningLeadTime = useTimer((s) => s.setWarningLeadTime);
  const setAutoStartNext = useTimer((s) => s.setAutoStartNext);
  const setDailyGoal = useTimer((s) => s.setDailyGoal);
  const clearHistory = useTimer((s) => s.clearHistory);

  const [launchAtLogin, setLaunchAtLogin] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [editing, setEditing] = useState<"work" | "break" | null>(null);
  const workMinutes = Math.round(workDuration / 60);
  const breakMinutes = Math.round(breakDuration / 60);

  useEffect(() => {
    if (!isTauri) return;
    isEnabled()
      .then(setLaunchAtLogin)
      .catch(() => {});
  }, []);

  const toggleLaunchAtLogin = async () => {
    try {
      if (launchAtLogin) await disable();
      else await enable();
      setLaunchAtLogin(!launchAtLogin);
    } catch {
      // Ignore — the OS may refuse; the UI stays in its last known state.
    }
  };

  return (
    <Page>
      <Section title="Work duration">
        <div className="flex gap-2 flex-wrap">
          {WORK_OPTIONS.map((m) => (
            <Chip
              key={m}
              active={workDuration === m * 60}
              onClick={() => setWorkDuration(m * 60)}
            >
              {m} min
            </Chip>
          ))}
          <Chip
            active={!WORK_OPTIONS.includes(workMinutes)}
            onClick={() => setEditing("work")}
          >
            {WORK_OPTIONS.includes(workMinutes) ? "Custom…" : `${workMinutes} min ✎`}
          </Chip>
        </div>
      </Section>

      <Section title="Break duration">
        <div className="flex gap-2 flex-wrap">
          {BREAK_OPTIONS.map((m) => (
            <Chip
              key={m}
              active={breakDuration === m * 60}
              onClick={() => setBreakDuration(m * 60)}
            >
              {m} min
            </Chip>
          ))}
          <Chip
            active={!BREAK_OPTIONS.includes(breakMinutes)}
            onClick={() => setEditing("break")}
          >
            {BREAK_OPTIONS.includes(breakMinutes) ? "Custom…" : `${breakMinutes} min ✎`}
          </Chip>
        </div>
      </Section>

      <Section
        title="Pre-break warning"
        hint="A short countdown and chime before the break takes over, so you can finish your thought."
      >
        <div className="flex gap-2 flex-wrap">
          {WARNING_OPTIONS.map((w) => (
            <Chip
              key={w.seconds}
              active={warningLeadTime === w.seconds}
              onClick={() => setWarningLeadTime(w.seconds)}
            >
              {w.label}
            </Chip>
          ))}
        </div>
      </Section>

      <Section
        title="Daily goal"
        hint="How many breaks you're aiming for each day. Shown on the Timer and Progress tabs."
      >
        <div className="flex gap-2 flex-wrap">
          {GOAL_OPTIONS.map((n) => (
            <Chip key={n} active={dailyGoal === n} onClick={() => setDailyGoal(n)}>
              {n} breaks
            </Chip>
          ))}
        </div>
      </Section>

      <Section
        title="Flow"
        hint="Auto-start begins the next work interval as soon as a break ends, so you never forget to restart the timer."
      >
        <div className="flex gap-2 flex-wrap">
          <Chip active={autoStartNext} onClick={() => setAutoStartNext(!autoStartNext)}>
            {autoStartNext ? "✓ " : ""}Auto-start next work session
          </Chip>
          {isTauri && (
            <Chip active={launchAtLogin} onClick={toggleLaunchAtLogin}>
              {launchAtLogin ? "✓ " : ""}Launch at login
            </Chip>
          )}
        </div>
      </Section>

      <Section
        title="Your data"
        hint="Everything is stored on this device — no account, no tracking, nothing sent anywhere. Resetting clears your break history, streak and check-ins; your profile and friends stay."
      >
        {confirmReset ? (
          <div className="flex gap-2 flex-wrap items-center">
            <span className="text-sm">Delete {historyCount} logged breaks?</span>
            <Chip
              active={false}
              onClick={() => {
                clearHistory();
                setConfirmReset(false);
              }}
            >
              Yes, reset
            </Chip>
            <Chip active={false} onClick={() => setConfirmReset(false)}>
              Cancel
            </Chip>
          </div>
        ) : (
          <Chip active={false} onClick={() => historyCount > 0 && setConfirmReset(true)}>
            Reset progress{historyCount === 0 ? " (nothing logged yet)" : ""}
          </Chip>
        )}
      </Section>

      {editing && (
        <DurationSheet
          title={editing === "work" ? "Work interval" : "Break length"}
          minutes={editing === "work" ? workMinutes : breakMinutes}
          {...(editing === "work" ? WORK_MINUTES : BREAK_MINUTES)}
          onSave={(m) =>
            editing === "work" ? setWorkDuration(m * 60) : setBreakDuration(m * 60)
          }
          onClose={() => setEditing(null)}
        />
      )}

      <div className="border-t border-border pt-6">
        <div className="text-sm font-medium">StrongDesk</div>
        <div className="text-xs text-muted mt-0.5">Version {APP_VERSION}</div>
        <p className="text-xs text-muted mt-3 leading-relaxed">
          Guided desk breaks built on a hand-authored library of 258 stretch,
          strength, and movement routines — personalised to your profile.
          {isTauri &&
            " Closing the window keeps StrongDesk running in the menu bar so your timer isn't interrupted."}
        </p>
        <p className="text-xs text-muted mt-2 leading-relaxed">
          Coming in v2.0: video demonstrations for every movement.
        </p>
        <p className="text-xs text-muted mt-2 leading-relaxed">
          StrongDesk offers general movement guidance, not medical advice.
          Stop if anything hurts, and check with a health professional first if
          you have an injury or a medical condition.
        </p>
      </div>
    </Page>
  );
}
