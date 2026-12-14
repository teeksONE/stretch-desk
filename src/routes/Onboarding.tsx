import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTimer } from "../features/timer/timerStore";
import type { SkillLevel, UserBodyArea } from "../content/library";
import {
  SKILL_OPTIONS,
  SPACE_OPTIONS,
  spaceInfo,
  spaceOf,
  type Space,
} from "../content/options";
import {
  AreaPicker,
  EquipmentPicker,
  OptionCard,
  PrimaryButton,
  toggleIn,
} from "../components/ui";

const STEPS = [
  {
    title: "Where will you work out?",
    blurb:
      "Help us build customised breaks that suit your workspace and environment.",
  },
  {
    title: "How comfortable are you with movement?",
    blurb: "Higher skill unlocks more advanced exercises. You can change this later.",
  },
  {
    title: "Where do you want to focus?",
    blurb:
      "Pick the areas you'd like to pay more attention to — or choose Full Body if you're not sure or want balanced sessions.",
  },
  {
    title: "Got any of these handy?",
    blurb: "Optional. Exercises that need equipment you don't have will be hidden.",
  },
];

// Shown once, before Step 1, on a first launch.
const INTRO = -1;

export default function Onboarding() {
  const navigate = useNavigate();
  const profile = useTimer((s) => s.profile);
  const updateProfile = useTimer((s) => s.updateProfile);

  // Edits stay local until "Get started", so backing out changes nothing.
  const returning = profile.onboardingComplete;
  const [step, setStep] = useState(returning ? 0 : INTRO);
  const [space, setSpace] = useState<Space>(spaceOf(profile));
  const [skill, setSkill] = useState<SkillLevel>(profile.skillLevel);
  const [areas, setAreas] = useState<UserBodyArea[]>(profile.areasOfFocus);
  const [equipment, setEquipment] = useState<string[]>(profile.equipment);

  const last = step === STEPS.length - 1;

  const finish = () => {
    const { workspace, canLieDown } = spaceInfo(space);
    updateProfile({
      workspace,
      canLieDown,
      skillLevel: skill,
      areasOfFocus: areas,
      equipment,
      onboardingComplete: true,
    });
    navigate("/");
  };

  // First launch: accept the safe defaults. Re-take: leave the profile as is.
  const skip = () => {
    updateProfile({ onboardingComplete: true });
    navigate(returning ? "/profile" : "/");
  };

  return (
    <div className="min-h-full app-bg text-text flex flex-col pt-safe pb-safe">
      <div className="flex-1 flex flex-col items-center justify-center px-5 py-8">
      <div className="w-full max-w-xl">
        {step === INTRO ? (
          <div className="animate-fade-up">
            <div className="flex items-center gap-2 font-semibold tracking-tight mb-8">
              <span className="h-2.5 w-2.5 rounded-full bg-accent shadow-glow" />
              StrongDesk
            </div>
            <h1 className="text-3xl font-semibold leading-tight mb-5">
              Four principles for a working body and mind.
            </h1>
            <p className="text-muted leading-relaxed mb-4">
              Prolonged sitting takes a toll — tight hips, weak glutes, a stiff
              upper back, a scattered mind. StrongDesk is built around four
              principles that counter it:{" "}
              <span className="text-text font-medium">
                Stretch, Strengthen, Move, Meditate
              </span>
              . Bodies need to move well. Minds need to function well. We think
              working on both leads to a healthier, happier day at the desk.
            </p>
            <p className="text-muted leading-relaxed">
              Set your work interval, pick your break length, choose how you
              want to spend it. Fully customisable, built around you.
            </p>
            <PrimaryButton
              onClick={() => setStep(0)}
              className="mt-10 w-full sm:w-auto sm:px-12"
            >
              Continue
            </PrimaryButton>
          </div>
        ) : (
        <>
        <div className="flex items-center justify-between">
          <div className="flex gap-2">
            {STEPS.map((_, i) => (
              <div
                key={i}
                className={`h-1.5 w-8 rounded-full transition-colors ${
                  i <= step ? "bg-accent" : "bg-raised"
                }`}
              />
            ))}
          </div>
          <div className="text-xs uppercase tracking-widest text-muted">
            Step {step + 1} of {STEPS.length}
          </div>
        </div>

        <div key={step} className="mt-8 animate-fade-up">
          <h2 className="text-2xl font-semibold mb-2">{STEPS[step].title}</h2>
          <p className="text-sm text-muted mb-6">{STEPS[step].blurb}</p>

          {step === 0 && (
            <div className="flex flex-col gap-3">
              {SPACE_OPTIONS.map((o) => (
                <OptionCard
                  key={o.id}
                  label={o.label}
                  blurb={o.blurb}
                  active={space === o.id}
                  onClick={() => setSpace(o.id)}
                />
              ))}
            </div>
          )}

          {step === 1 && (
            <div className="flex flex-col gap-3">
              {SKILL_OPTIONS.map((s) => (
                <OptionCard
                  key={s.id}
                  label={s.label}
                  blurb={s.blurb}
                  active={skill === s.id}
                  onClick={() => setSkill(s.id)}
                />
              ))}
            </div>
          )}

          {step === 2 && (
            <>
              <AreaPicker
                selected={areas}
                onToggle={(a) => setAreas((prev) => toggleIn(prev, a))}
                onClear={() => setAreas([])}
              />
            </>
          )}

          {step === 3 && (
            <>
              <EquipmentPicker
                selected={equipment}
                onToggle={(id) => setEquipment((prev) => toggleIn(prev, id))}
                onClear={() => setEquipment([])}
              />
              {equipment.length === 0 && (
                <p className="text-xs text-muted mt-4">
                  None means bodyweight-only exercises — plenty to work with.
                </p>
              )}
            </>
          )}
        </div>

        <div className="mt-10 flex items-center justify-between">
          {step > 0 || !returning ? (
            <button
              onClick={() => setStep((s) => s - 1)}
              className="px-4 py-2 text-sm text-muted hover:text-text"
            >
              ← Back
            </button>
          ) : (
            <span />
          )}
          <PrimaryButton onClick={last ? finish : () => setStep((s) => s + 1)}>
            {last ? (returning ? "Save profile" : "Get started") : "Next →"}
          </PrimaryButton>
        </div>
        </>
        )}

        <div className="mt-6 text-center">
          <button onClick={skip} className="text-xs text-muted hover:text-text">
            {returning
              ? "Cancel — keep my current profile"
              : "Skip onboarding — I'll set this up later"}
          </button>
        </div>

        {!returning && (
          <p className="mt-8 text-center text-[11px] leading-relaxed text-muted/80">
            StrongDesk offers general movement guidance, not medical advice.
            Stop if anything hurts, and check with a health professional first
            if you have an injury or a medical condition.
          </p>
        )}
      </div>
      </div>
    </div>
  );
}
