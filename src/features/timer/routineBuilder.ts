import {
  STRETCH_LIBRARY,
  STRENGTHEN_LIBRARY,
  USER_AREA_TO_CLINICAL,
  type ClinicalArea,
  type LibraryItem,
  type SkillLevel,
  type UserBodyArea,
} from "../../content/library";
import { libraryEquipmentSatisfied } from "../../content/equipment";
import { mediaFor } from "../../content/media";
import {
  MOVE_ROUTINES,
  MEDITATE_ROUTINES,
} from "../../content/legacyRoutines";
import type { Category } from "../../content/options";
import type { Profile } from "./timerStore";

export type RoutineStep = {
  name: string;
  durationSeconds: number;
  instruction: string;
  // Path to a demonstration image/video for this movement. Absent/null until the
  // professionally-produced media is authored (and always absent for Move/Meditate
  // activity prompts). The break overlay renders a placeholder frame when unset.
  media?: string | null;
  // Body area this step works (library movements only) — feeds the body-area
  // coverage shown on the Progress tab.
  area?: UserBodyArea;
};

const CLINICAL_TO_USER_AREA = new Map<ClinicalArea, UserBodyArea>(
  (Object.keys(USER_AREA_TO_CLINICAL) as UserBodyArea[]).flatMap((user) =>
    USER_AREA_TO_CLINICAL[user].map((clinical) => [clinical, user] as const),
  ),
);

const SKILL_RANK: Record<SkillLevel, number> = {
  beginner: 0,
  intermediate: 1,
  advanced: 2,
  pro: 3,
};

export interface BuiltRoutine {
  name: string;        // routine-level label, e.g. "Stretch" or "Box breathing"
  steps: RoutineStep[];
}

// Seconds of movement a break earns. Every step the user has moved past counts
// in full — whether its timer ran out or they tapped "Up next" because they'd
// finished the reps — and the step they're on counts for the time spent on it.
// (Counting wall-clock time instead logged ~0 minutes for anyone who paced the
// routine themselves.)
export function creditedSeconds(
  steps: readonly { durationSeconds: number }[],
  stepIndex: number,
  currentStepElapsed: number,
): number {
  const done = Math.max(0, Math.min(Math.floor(stepIndex) || 0, steps.length));
  let total = 0;
  for (let i = 0; i < done; i++) total += steps[i].durationSeconds;
  const current = steps[done];
  if (current && Number.isFinite(currentStepElapsed)) {
    total += Math.min(current.durationSeconds, Math.max(0, currentStepElapsed));
  }
  return Math.round(total);
}

// `rng` is injectable so tests can make sampling deterministic.
export function buildRoutine(
  profile: Profile,
  category: Category,
  targetSeconds: number,
  rng: () => number = Math.random,
): BuiltRoutine {
  if (category === "move") return pickLegacyRoutine(MOVE_ROUTINES, "Move", rng);
  if (category === "meditate")
    return pickLegacyRoutine(MEDITATE_ROUTINES, "Meditate", rng);

  const strength = category === "strength";
  const library = strength ? STRENGTHEN_LIBRARY : STRETCH_LIBRARY;
  const target =
    Number.isFinite(targetSeconds) && targetSeconds > 0 ? targetSeconds : 300;

  // Never fall back to the unfiltered library: serving a floor exercise to
  // someone who can't lie down, or a pro movement to a beginner, is worse than
  // serving nothing. The overlay explains how to broaden the profile instead.
  const chosen = sampleByScore(filterLibrary(library, profile), profile, target, rng);
  return {
    name: strength ? "Strength" : "Stretch",
    steps: chosen.map((it) => libraryItemToStep(it, category)),
  };
}

function contextAllowed(item: LibraryItem, profile: Profile): boolean {
  // Lying-down exercises require explicit floor access regardless of workspace.
  if (item.context === "Lying down") return profile.canLieDown;
  // Seated-only workspaces exclude standing exercises.
  if (profile.workspace === "seated") {
    return item.context === "Seated" || item.context === "Seated or standing";
  }
  // standing-ok permits seated and standing items.
  return true;
}

function filterLibrary(library: LibraryItem[], profile: Profile): LibraryItem[] {
  const userSkill = SKILL_RANK[profile.skillLevel];
  return library.filter((item) => {
    if (SKILL_RANK[item.skillLevel] > userSkill) return false;
    if (!contextAllowed(item, profile)) return false;
    if (!libraryEquipmentSatisfied(item.equipment, profile.equipment))
      return false;
    return true;
  });
}

function sampleByScore(
  pool: LibraryItem[],
  profile: Profile,
  targetSeconds: number,
  rng: () => number,
): LibraryItem[] {
  const focusClinical = new Set<ClinicalArea>(
    profile.areasOfFocus.flatMap((a) => USER_AREA_TO_CLINICAL[a]),
  );

  // Focus-area items are 4x as likely; everything else stays eligible so a
  // routine still rounds out with full-body work.
  const scored = pool.map((item) => ({
    item,
    score: focusClinical.has(item.area) ? 4 : 1,
  }));

  // Weighted sample without replacement, stopping when accumulated duration
  // meets the target.
  const picked: LibraryItem[] = [];
  let accumulated = 0;
  const remaining = [...scored];

  while (remaining.length > 0 && accumulated < targetSeconds) {
    const totalScore = remaining.reduce((sum, p) => sum + p.score, 0);
    let r = rng() * totalScore;
    let idx = remaining.length - 1;
    for (let i = 0; i < remaining.length; i++) {
      r -= remaining[i].score;
      if (r <= 0) {
        idx = i;
        break;
      }
    }
    const choice = remaining.splice(idx, 1)[0];
    picked.push(choice.item);
    accumulated += stepTotalSeconds(choice.item);
  }

  return picked;
}

function stepTotalSeconds(item: LibraryItem): number {
  // Library `durationSeconds` is the *total* time the exercise takes,
  // not per-rep. Reps and duration are independent: reps tell you how
  // many to do, duration tells you how long the whole thing takes.
  return Math.max(1, item.durationSeconds);
}

function libraryItemToStep(
  item: LibraryItem,
  category: Category,
): RoutineStep {
  const dur = stepTotalSeconds(item);
  // Prefer the authored description; fall back to a synthesised line for any
  // item that doesn't yet have one.
  const instruction = item.description?.trim()
    ? item.description.trim()
    : synthesiseInstruction(item, category, dur);
  return {
    name: item.name,
    durationSeconds: dur,
    instruction,
    media: mediaFor(item.name),
    area: CLINICAL_TO_USER_AREA.get(item.area),
  };
}

function synthesiseInstruction(
  item: LibraryItem,
  category: Category,
  dur: number,
): string {
  const reps = Math.max(1, item.repetitions);
  const muscle = item.primaryMuscle ? `Target: ${item.primaryMuscle}.` : "";
  const equipHint = item.equipment ? ` Equipment: ${item.equipment}.` : "";
  let action: string;
  if (category === "strength") {
    action = reps > 1 ? `${reps} reps over the timer.` : "Work to the timer.";
  } else {
    action =
      item.holdSeconds && reps > 1
        ? `${reps} reps — hold ~${item.holdSeconds}s each.`
        : item.holdSeconds
          ? `Hold for ${item.holdSeconds}s.`
          : `Hold for ${dur}s.`;
  }
  return [muscle, action].filter(Boolean).join(" ").trim() + equipHint;
}

function pickLegacyRoutine(
  routines: { name: string; steps: RoutineStep[] }[],
  categoryLabel: string,
  rng: () => number,
): BuiltRoutine {
  const idx = Math.min(routines.length - 1, Math.floor(rng() * routines.length));
  const r = routines[idx];
  return {
    name: `${categoryLabel} — ${r.name}`,
    steps: r.steps,
  };
}
