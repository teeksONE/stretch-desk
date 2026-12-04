import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTimer, type Workspace } from "../features/timer/timerStore";
import type { SkillLevel, UserBodyArea } from "../content/library";
import { SKILL_OPTIONS, WORKSPACE_OPTIONS } from "../content/options";
import {
  AreaPicker,
  EquipmentPicker,
  OptionCard,
  PrimaryButton,
  toggleIn,
} from "../components/ui";

const STEPS = [
  {
    title: "Tell us about your workout space",
    blurb: "This decides whether breaks include standing or floor-based moves.",
  },
  {
    title: "How comfortable are you with movement?",
    blurb: "Higher skill unlocks more advanced exercises. You can change this later.",
  },
  {
    title: "Which areas would you like to focus on?",
    blurb:
      "Pick any that bother you or that you'd like to spend more time on. Breaks will prioritise these and round out with full-body work.",
  },
  {
    title: "Got any of these handy?",
    blurb: "Optional. Exercises that need equipment you don't have will be hidden.",
  },
];

export default function Onboarding() {
  const navigate = useNavigate();
  const profile = useTimer((s) => s.profile);
  const updateProfile = useTimer((s) => s.updateProfile);

  // Edits stay local until "Get started", so backing out changes nothing.
  const [step, setStep] = useState(0);
  const [workspace, setWorkspace] = useState<Workspace>(profile.workspace);
  const [canLieDown, setCanLieDown] = useState(profile.canLieDown);
  const [skill, setSkill] = useState<SkillLevel>(profile.skillLevel);
  const [areas, setAreas] = useState<UserBodyArea[]>(profile.areasOfFocus);
  const [equipment, setEquipment] = useState<string[]>(profile.equipment);

  const last = step === STEPS.length - 1;
  const returning = profile.onboardingComplete;

  const finish = () => {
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
              {WORKSPACE_OPTIONS.map((w) => (
                <OptionCard
                  key={w.id}
                  label={w.label}
                  blurb={w.blurb}
                  active={workspace === w.id}
                  onClick={() => setWorkspace(w.id)}
                />
              ))}
              <div className="mt-2">
                <OptionCard
                  label="I can lie on the floor at my workspace"
                  blurb="Unlocks floor-based exercises. Leave off and we'll skip anything that needs lying down."
                  active={canLieDown}
                  onClick={() => setCanLieDown((v) => !v)}
                />
              </div>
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
              />
              {areas.length === 0 && (
                <p className="text-xs text-muted mt-4">
                  Nothing selected means full-body — that's a fine default.
                </p>
              )}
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
          {step > 0 ? (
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

        <div className="mt-6 text-center">
          <button onClick={skip} className="text-xs text-muted hover:text-text">
            {returning
              ? "Cancel — keep my current profile"
              : "Skip onboarding — I'll set this up later"}
          </button>
        </div>

        {!returning && (
          <p className="mt-8 text-center text-[11px] leading-relaxed text-muted/80">
            Stretch Desk offers general movement guidance, not medical advice.
            Stop if anything hurts, and check with a health professional first
            if you have an injury or a medical condition.
          </p>
        )}
      </div>
      </div>
    </div>
  );
}
