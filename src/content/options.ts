// Shared option lists used by the Timer, Onboarding, Profile and Break screens.
import type { SkillLevel, UserBodyArea } from "./library";

export type Category = "stretch" | "strength" | "move" | "meditate";
export type Workspace = "seated" | "standing-ok";

export const CATEGORIES: {
  id: Category;
  label: string;
  emoji: string;
  blurb: string;
}[] = [
  { id: "stretch", label: "Stretch", emoji: "🧘", blurb: "Release tension" },
  { id: "strength", label: "Strength", emoji: "💪", blurb: "Build resilience" },
  { id: "move", label: "Move", emoji: "🚶", blurb: "Get the blood going" },
  { id: "meditate", label: "Meditate", emoji: "🌿", blurb: "Reset your head" },
];

export const CATEGORY_IDS: Category[] = CATEGORIES.map((c) => c.id);

export function categoryInfo(id: string | undefined) {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];
}

export const SKILL_OPTIONS: { id: SkillLevel; label: string; blurb: string }[] =
  [
    {
      id: "beginner",
      label: "Beginner",
      blurb: "Beginner-level exercises only. Start gentle.",
    },
    {
      id: "intermediate",
      label: "Intermediate",
      blurb: "Includes beginner and intermediate exercises.",
    },
    {
      id: "advanced",
      label: "Advanced",
      blurb: "Beginner + intermediate + advanced exercises.",
    },
    {
      id: "pro",
      label: "Pro",
      blurb: "The full library, including high-skill movements.",
    },
  ];

// The three workout-space choices shown to the user. Each maps onto the two
// profile fields the routine builder filters on.
export type Space = "seated" | "standing" | "dedicated";

export const SPACE_OPTIONS: {
  id: Space;
  label: string;
  blurb: string;
  workspace: Workspace;
  canLieDown: boolean;
}[] = [
  {
    id: "seated",
    label: "Seated only",
    blurb: "I can only work out in my chair.",
    workspace: "seated",
    canLieDown: false,
  },
  {
    id: "standing",
    label: "I can stand & move",
    blurb: "I can stand at my desk and move a little.",
    workspace: "standing-ok",
    canLieDown: false,
  },
  {
    id: "dedicated",
    label: "I have a dedicated workout space",
    blurb: "Unlocks seated, standing, and floor-based movements.",
    workspace: "standing-ok",
    canLieDown: true,
  },
];

export function spaceOf(p: { workspace: Workspace; canLieDown: boolean }): Space {
  if (p.workspace === "seated") return "seated";
  return p.canLieDown ? "dedicated" : "standing";
}

export function spaceInfo(id: Space) {
  return SPACE_OPTIONS.find((o) => o.id === id) ?? SPACE_OPTIONS[1];
}

// Display order for body areas (head to toe).
export const USER_AREAS: UserBodyArea[] = [
  "neck",
  "shoulders",
  "chest",
  "back",
  "arms",
  "hips",
  "legs",
];

// How the user says their body feels after a break (1 = worst, 5 = best).
export const FEELINGS: { value: number; emoji: string; label: string }[] = [
  { value: 1, emoji: "😣", label: "Sore" },
  { value: 2, emoji: "😕", label: "Stiff" },
  { value: 3, emoji: "😐", label: "Okay" },
  { value: 4, emoji: "🙂", label: "Good" },
  { value: 5, emoji: "😄", label: "Great" },
];
