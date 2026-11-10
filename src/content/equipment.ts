// Canonical equipment list shown to the user during onboarding/profile.
// Library items reference equipment via free text (e.g. "Tennis ball or towel"),
// which `libraryEquipmentSatisfied` interprets.

export type Equipment =
  | "towel"
  | "tennis-ball"
  | "resistance-band"
  | "foam-roller"
  | "yoga-mat"
  | "weights";

export interface EquipmentOption {
  id: Equipment;
  label: string;
  hint?: string;
}

export const EQUIPMENT_OPTIONS: EquipmentOption[] = [
  { id: "towel", label: "Towel", hint: "Anything rollable works" },
  { id: "tennis-ball", label: "Tennis ball", hint: "Or any small firm ball" },
  { id: "resistance-band", label: "Resistance band" },
  { id: "foam-roller", label: "Foam roller" },
  { id: "yoga-mat", label: "Yoga mat or block" },
  { id: "weights", label: "Dumbbell or kettlebell", hint: "Any light weight" },
];

// What one alternative in an equipment string asks for:
//  - an Equipment id: the user must own it
//  - "household": something every desk worker has to hand (chair, wall, bag…)
//  - "unavailable": gear we don't offer in the profile (pull-up bar, gym ball)
type Requirement = Equipment | "household" | "unavailable";

function classify(alternative: string): Requirement {
  const t = alternative.trim();
  if (t.includes("pull-up") || t.includes("stability")) return "unavailable";
  if (t.includes("towel")) return "towel";
  if (t.includes("roller")) return "foam-roller";
  if (t.includes("band")) return "resistance-band";
  if (/\b(mat|block|yoga)\b/.test(t)) return "yoga-mat";
  if (/dumbbell|kettlebell|weight/.test(t)) return "weights";
  if (t.includes("ball")) return "tennis-ball";
  // Chair, bench, wall, step, cushion, bags, strap, partner, small object…
  return "household";
}

// Decide whether the user can do an item given the equipment they own.
// "X or Y" / "X/Y" are alternatives — any one is enough. Anything marked
// "optional" never blocks an exercise.
export function libraryEquipmentSatisfied(
  itemEquipment: string | null,
  userEquipment: readonly string[],
): boolean {
  if (!itemEquipment) return true;
  const text = itemEquipment.toLowerCase();
  if (text.includes("optional")) return true;
  return text.split(/\s+or\s+|\//).some((alt) => {
    const req = classify(alt);
    if (req === "household") return true;
    if (req === "unavailable") return false;
    return userEquipment.includes(req);
  });
}
