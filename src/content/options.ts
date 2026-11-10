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

export const WORKSPACE_OPTIONS: {
  id: Workspace;
  label: string;
  blurb: string;
}[] = [
  {
    id: "seated",
    label: "Seated only",
    blurb: "I want exercises I can do without leaving my chair.",
  },
  {
    id: "standing-ok",
    label: "I can stand and move",
    blurb: "I have room to stand and walk around at my workspace.",
  },
];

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
