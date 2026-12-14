import { useEffect, useRef, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import {
  formatTime,
  useTimer,
  type BreakResult,
} from "../features/timer/timerStore";
import {
  buildRoutine,
  creditedSeconds,
  type BuiltRoutine,
} from "../features/timer/routineBuilder";
import {
  CATEGORY_IDS,
  FEELINGS,
  categoryInfo,
  type Category,
} from "../content/options";
import { platform } from "../platform";
import { PrimaryButton, ProgressRing } from "../components/ui";
import { playChime } from "../features/timer/chime";

// Seconds the break must be on screen before Done / Skip unlock.
const LOCKOUT_SECONDS = 10;

// The demonstration frame. Renders produced media when a step has it, otherwise
// a designed placeholder so the layout reads as finished today and simply gets
// richer as visual content is added per movement.
function MediaFrame({ media, emoji }: { media?: string | null; emoji: string }) {
  const isVideo = !!media && /\.(mp4|webm|mov)$/i.test(media);
  return (
    <div className="h-[26vh] min-h-[9rem] max-w-full aspect-video shrink-0 rounded-2xl overflow-hidden border border-border bg-gradient-to-br from-raised to-bg flex items-center justify-center">
      {media ? (
        isVideo ? (
          <video
            src={media}
            autoPlay
            loop
            muted
            playsInline
            className="w-full h-full object-cover"
          />
        ) : (
          <img src={media} alt="" className="w-full h-full object-cover" />
        )
      ) : (
        <div className="flex flex-col items-center gap-2 text-center px-6">
          <div className="text-6xl opacity-80">{emoji}</div>
          <div className="text-xs uppercase tracking-widest text-muted/70">
            Guided demo
          </div>
        </div>
      )}
    </div>
  );
}

type Stage = "routine" | "confirm-skip" | "check-in";

// The guided break itself. Host-agnostic: the desktop overlay window and the
// inline web/mobile view both render this and differ only in `onFinish`.
export function BreakScreen({
  category,
  durationSeconds,
  onFinish,
}: {
  category: Category;
  durationSeconds: number;
  onFinish: (result: BreakResult) => void;
}) {
  const label = categoryInfo(category);
  const profile = useTimer((s) => s.profile);

  // Build the routine once at mount — we don't want it reshuffling on rerender.
  const [routine] = useState<BuiltRoutine>(() =>
    buildRoutine(profile, category, durationSeconds),
  );

  const openedAt = useRef(Date.now());
  const stepStartedAt = useRef(Date.now());
  const [elapsed, setElapsed] = useState(0);
  const [stepIndex, setStepIndex] = useState(0);
  const [stepRemaining, setStepRemaining] = useState(
    routine.steps[0]?.durationSeconds ?? 0,
  );
  const [stage, setStage] = useState<Stage>("routine");
  const finished = useRef(false);

  const totalSteps = routine.steps.length;
  const currentStep = routine.steps[stepIndex] ?? null;
  const nextStep = routine.steps[stepIndex + 1] ?? null;
  const canDismiss = elapsed >= LOCKOUT_SECONDS;
  const overallRemaining = Math.max(0, durationSeconds - elapsed);

  // Wall-clock based so a throttled or backgrounded webview can't drift.
  useEffect(() => {
    const id = setInterval(
      () => setElapsed(Math.floor((Date.now() - openedAt.current) / 1000)),
      500,
    );
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const step = routine.steps[stepIndex];
    if (!step) return;
    setStepRemaining(step.durationSeconds);
    const start = Date.now();
    stepStartedAt.current = start;
    const id = setInterval(() => {
      const next = Math.max(
        0,
        step.durationSeconds - Math.floor((Date.now() - start) / 1000),
      );
      setStepRemaining(next);
      if (next <= 0) {
        clearInterval(id);
        setStepIndex((i) => i + 1);
      }
    }, 200);
    return () => clearInterval(id);
  }, [stepIndex, routine]);

  // Phones dim and lock within seconds; hold the screen on for the break.
  useEffect(() => {
    platform.keepAwake(true);
    return () => platform.keepAwake(false);
  }, []);

  // Cue each step change by sound and touch — eyes are often off the screen.
  useEffect(() => {
    if (stepIndex === 0) return;
    playChime(stepIndex >= totalSteps ? 880 : 660);
    platform.haptic();
  }, [stepIndex, totalSteps]);

  const advance = () => setStepIndex((i) => Math.min(i + 1, totalSteps));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") e.preventDefault();
      if (e.key === "ArrowRight") advance();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [totalSteps]);

  const finish = (completed: boolean, feeling?: number) => {
    if (finished.current) return; // double-click guard
    finished.current = true;
    const now = Date.now();
    // Steps the user actually reached decide which body areas get credit.
    const reached = routine.steps.slice(0, stepIndex + 1);
    onFinish({
      completed,
      // Credit comes from the steps worked through, so leaving the screen open
      // over lunch can't log an hour of movement. With no steps to follow
      // ("move however feels good"), fall back to time on screen.
      activeSeconds:
        totalSteps === 0
          ? Math.min(Math.floor((now - openedAt.current) / 1000), durationSeconds)
          : creditedSeconds(
              routine.steps,
              stepIndex,
              (now - stepStartedAt.current) / 1000,
            ),
      areas: [...new Set(reached.flatMap((s) => (s.area ? [s.area] : [])))],
      feeling,
    });
  };

  const lockedClass = "opacity-30 cursor-default";

  return (
    <div className="fixed inset-0 app-bg text-text overflow-y-auto pt-safe pb-safe">
      <div className="min-h-full flex flex-col items-center px-5 sm:px-8 py-6">
        {/* Header */}
        <div className="w-full max-w-3xl flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <span className="text-3xl">{label.emoji}</span>
            <div>
              <div className="text-[10px] uppercase tracking-widest text-muted">
                Break time
              </div>
              <div className="font-semibold leading-tight">
                {routine.name || label.label}
              </div>
            </div>
          </div>
          <div
            className={`text-sm font-mono tabular-nums ${
              overallRemaining === 0 ? "text-good" : "text-muted"
            }`}
          >
            {overallRemaining === 0 ? "Break complete ✓" : formatTime(overallRemaining)}
          </div>
        </div>

        {/* One segment per step */}
        {totalSteps > 0 && (
          <div className="w-full max-w-3xl flex gap-1 mb-4" aria-hidden>
            {routine.steps.map((_, i) => (
              <div
                key={i}
                className={`h-1 flex-1 rounded-full transition-colors duration-500 ${
                  i < stepIndex ? "bg-accent" : i === stepIndex ? "bg-accent/50" : "bg-raised"
                }`}
              />
            ))}
          </div>
        )}

        {/* Body */}
        <div className="flex-1 w-full flex flex-col items-center justify-center gap-4">
          {stage === "check-in" ? (
            <div className="flex flex-col items-center text-center animate-fade-up">
              <div className="text-3xl font-semibold mb-2">Nice work.</div>
              <p className="text-muted mb-6">How does your body feel right now?</p>
              <div className="flex gap-2 sm:gap-3">
                {FEELINGS.map((f) => (
                  <button
                    key={f.value}
                    onClick={() => finish(true, f.value)}
                    className="flex flex-col items-center gap-1 w-16 py-3 rounded-2xl border border-border bg-surface hover:border-accent hover:bg-accent/10 transition"
                  >
                    <span className="text-3xl">{f.emoji}</span>
                    <span className="text-[11px] text-muted">{f.label}</span>
                  </button>
                ))}
              </div>
              <button
                onClick={() => finish(true)}
                className="mt-6 text-xs text-muted hover:text-text"
              >
                Skip check-in
              </button>
            </div>
          ) : totalSteps === 0 ? (
            <div className="max-w-xl text-center">
              <p className="text-lg mb-2">
                No exercises match your profile for this category.
              </p>
              <p className="text-sm text-muted">
                Stand up and move however feels good — then open the Profile tab
                and broaden your skill level, workout space, or equipment.
              </p>
            </div>
          ) : currentStep ? (
            <>
              <div className="text-xs text-muted">
                Step {stepIndex + 1} of {totalSteps}
              </div>
              <h2 className="text-3xl sm:text-4xl font-medium text-center -mt-2">
                {currentStep.name}
              </h2>
              <MediaFrame media={currentStep.media} emoji={label.emoji} />
              <p className="max-w-2xl text-left text-base text-muted leading-relaxed">
                {currentStep.instruction}
              </p>
              <div className="flex items-center gap-5">
                <ProgressRing
                  progress={1 - stepRemaining / currentStep.durationSeconds}
                  size={88}
                  stroke={6}
                >
                  <span className="text-xl font-mono tabular-nums">
                    {stepRemaining >= 60 ? formatTime(stepRemaining) : `${stepRemaining}s`}
                  </span>
                </ProgressRing>
                <button
                  onClick={advance}
                  className="text-left px-5 py-3 border border-border rounded-xl bg-surface hover:border-muted/60 transition"
                >
                  <div className="text-[10px] uppercase tracking-widest text-muted">
                    {nextStep ? "Up next" : "Last one"}
                  </div>
                  <div className="text-sm">
                    {nextStep ? nextStep.name : "Finish routine"} →
                  </div>
                </button>
              </div>
            </>
          ) : (
            <div className="text-center">
              <div className="text-3xl font-semibold mb-2">Routine complete</div>
              <p className="text-muted">
                Take a breath. When you're ready, hit Done to get back to it.
              </p>
            </div>
          )}
        </div>

        {/* Footer actions */}
        {stage !== "check-in" && (
          <div className="flex flex-col items-center gap-2 mt-4 min-h-[6rem]">
            {stage === "confirm-skip" ? (
              <>
                <div className="text-sm text-muted">
                  Skip this break? It only takes a few minutes.
                </div>
                <div className="flex gap-3">
                  <PrimaryButton onClick={() => setStage("routine")}>
                    Keep going
                  </PrimaryButton>
                  <button
                    onClick={() => finish(false)}
                    className="px-5 py-3 rounded-xl border border-border text-muted hover:text-text"
                  >
                    Skip break
                  </button>
                </div>
              </>
            ) : (
              <>
                <PrimaryButton
                  onClick={() => canDismiss && setStage("check-in")}
                  className={`px-12 text-lg ${canDismiss ? "" : lockedClass}`}
                >
                  {canDismiss ? "Done" : `Done in ${LOCKOUT_SECONDS - elapsed}s`}
                </PrimaryButton>
                <button
                  onClick={() => canDismiss && setStage("confirm-skip")}
                  className={`text-xs text-muted transition ${
                    canDismiss ? "hover:text-text" : lockedClass
                  }`}
                >
                  Skip
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// Desktop overlay window (opened by Rust at #/break/<category>?duration=<s>).
// It runs in its own webview, so the result goes back to the main window as an
// event rather than a direct store call.
export function BreakWindow() {
  const { exerciseId } = useParams();
  const [searchParams] = useSearchParams();
  const category = CATEGORY_IDS.includes(exerciseId as Category)
    ? (exerciseId as Category)
    : "stretch";
  const parsed = parseInt(searchParams.get("duration") ?? "", 10);
  const duration = Number.isFinite(parsed) && parsed > 0 ? parsed : 300;
  return (
    <BreakScreen
      category={category}
      durationSeconds={duration}
      onFinish={platform.finishBreak}
    />
  );
}
