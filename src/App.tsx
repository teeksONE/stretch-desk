import { Outlet, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState, type ReactNode } from "react";
import { useTimer } from "./features/timer/timerStore";
import { isTauri, platform } from "./platform";
import { BreakScreen } from "./routes/BreakOverlay";

// Root of the main window. Owns everything that must keep running no matter
// which screen is showing: the timer tick, break results coming back from the
// overlay window, and the first-launch onboarding redirect.
export function MainWindow() {
  const tick = useTimer((s) => s.tick);
  const endBreak = useTimer((s) => s.endBreak);
  const phase = useTimer((s) => s.phase);
  const category = useTimer((s) => s.category);
  const breakDuration = useTimer((s) => s.breakDuration);
  const onboardingComplete = useTimer((s) => s.profile.onboardingComplete);
  const startBreakNow = useTimer((s) => s.startBreakNow);
  const { pathname } = useLocation();
  const navigate = useNavigate();

  // On iOS, saved data loads asynchronously. Render nothing until it has, or a
  // returning user would flash through first-launch onboarding.
  const [hydrated, setHydrated] = useState(() => useTimer.persist.hasHydrated());
  useEffect(() => {
    if (useTimer.persist.hasHydrated()) setHydrated(true);
    return useTimer.persist.onFinishHydration(() => setHydrated(true));
  }, []);

  useEffect(() => {
    if (hydrated && !onboardingComplete && pathname !== "/onboarding") {
      navigate("/onboarding", { replace: true });
    }
  }, [hydrated, onboardingComplete, pathname, navigate]);

  useEffect(() => {
    const run = () => tick();
    const id = setInterval(run, 1000);
    // Catch up immediately when the window/tab comes back to the foreground.
    document.addEventListener("visibilitychange", run);
    window.addEventListener("focus", run);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", run);
      window.removeEventListener("focus", run);
    };
  }, [tick]);

  useEffect(() => platform.onBreakFinished(endBreak), [endBreak]);

  // Tapping the break notification goes straight into the break — including
  // from a cold start, when there's no running timer left to trigger it.
  useEffect(() => {
    if (!hydrated) return;
    return platform.onReminderTapped(startBreakNow);
  }, [hydrated, startBreakNow]);

  if (!hydrated) return <div className="h-full app-bg" />;

  // Web / mobile: no separate overlay window, so the break takes over this view.
  if (!isTauri && phase === "break") {
    return (
      <BreakScreen
        category={category}
        durationSeconds={breakDuration}
        onFinish={endBreak}
      />
    );
  }
  return <Outlet />;
}

const icon = (d: string): ReactNode => (
  <svg
    viewBox="0 0 24 24"
    className="h-5 w-5"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.8"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d={d} />
  </svg>
);

const TABS: { to: string; label: string; icon: ReactNode }[] = [
  {
    to: "/profile",
    label: "Profile",
    icon: icon("M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20a7.5 7.5 0 0 1 15 0"),
  },
  {
    to: "/",
    label: "Timer",
    icon: icon("M12 21a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM12 9v4l2.5 2M9.5 2.5h5"),
  },
  {
    to: "/progress",
    label: "Progress",
    icon: icon("M5 20V11M12 20V4M19 20v-6"),
  },
  {
    to: "/friends",
    label: "Friends",
    icon: icon(
      "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM2.5 20a6.5 6.5 0 0 1 13 0M16.5 11a3 3 0 1 0-1-5.8M17.5 14.2a5.5 5.5 0 0 1 4 5.3",
    ),
  },
  {
    to: "/settings",
    label: "Settings",
    icon: icon("M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5"),
  },
];

// Tabbed chrome: a top bar on desktop-sized windows, a thumb-reachable bottom
// bar on phone-sized ones.
export function Shell() {
  return (
    <div className="h-full flex flex-col app-bg">
      <header className="border-b border-border/70 pt-safe">
        <div className="flex items-center justify-between px-5 py-3">
        <div className="flex items-center gap-2 font-semibold tracking-tight py-1">
          <span className="h-2.5 w-2.5 rounded-full bg-accent shadow-glow" />
          Stretch Desk
        </div>
        <nav className="hidden sm:flex gap-1 text-sm">
          {TABS.map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              end
              className={({ isActive }) =>
                `px-3 py-1.5 rounded-lg transition ${
                  isActive
                    ? "bg-raised text-text"
                    : "text-muted hover:text-text"
                }`
              }
            >
              {t.label}
            </NavLink>
          ))}
        </nav>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto">
        <Outlet />
      </main>

      <nav className="sm:hidden grid grid-cols-5 border-t border-border/70 bg-bg/95 backdrop-blur pb-safe">
        {TABS.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end
            className={({ isActive }) =>
              `flex flex-col items-center gap-1 py-2.5 text-[10px] transition ${
                isActive ? "text-accent" : "text-muted"
              }`
            }
          >
            {t.icon}
            {t.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
