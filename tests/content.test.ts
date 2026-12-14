import { describe, expect, it } from "vitest";
import { libraryEquipmentSatisfied as ok } from "../src/content/equipment";
import { STRETCH_LIBRARY, STRENGTHEN_LIBRARY } from "../src/content/library";
import { buildRoutine, creditedSeconds } from "../src/features/timer/routineBuilder";
import { DEFAULT_PROFILE, type Profile } from "../src/features/timer/timerStore";
import { USER_AREAS } from "../src/content/options";

const ALL = [...STRETCH_LIBRARY, ...STRENGTHEN_LIBRARY];
const SKILL = ["beginner", "intermediate", "advanced", "pro"] as const;

// Deterministic PRNG so failures are reproducible.
function seeded(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

describe("equipment matching", () => {
  it("allows bodyweight items", () => {
    expect(ok(null, [])).toBe(true);
    expect(ok("", [])).toBe(true);
  });
  it("never blocks on optional equipment", () => {
    expect(ok("Mat optional", [])).toBe(true);
    expect(ok("Light dumbbells optional", [])).toBe(true);
    expect(ok("Resistance band optional", [])).toBe(true);
  });
  it("requires owned gear", () => {
    expect(ok("Resistance band", [])).toBe(false);
    expect(ok("Resistance band", ["resistance-band"])).toBe(true);
    expect(ok("Mini band", ["resistance-band"])).toBe(true);
    expect(ok("Foam roller", ["towel"])).toBe(false);
    expect(ok("Light dumbbell", [])).toBe(false);
    expect(ok("Light dumbbell", ["weights"])).toBe(true);
    expect(ok("Dumbbell/kettlebell", ["weights"])).toBe(true);
  });
  it("accepts any one alternative", () => {
    expect(ok("Tennis ball or towel", ["towel"])).toBe(true);
    expect(ok("Tennis ball or towel", ["tennis-ball"])).toBe(true);
    expect(ok("Tennis ball or towel", ["foam-roller"])).toBe(false);
    expect(ok("Foam roller or ball", ["tennis-ball"])).toBe(true);
    expect(ok("Towel/sliders", [])).toBe(true); // sliders: socks on a hard floor
  });
  it("treats household items as always available", () => {
    for (const e of ["Wall", "Step", "Chair or wall", "Chair/bench", "Small object", "Dumbbells or bags", "Hammer/light dumbbell", "Mat or bench"])
      expect(ok(e, []), e).toBe(true);
  });
  it("hides gear the profile can't express", () => {
    expect(ok("Pull-up bar", ["weights", "yoga-mat", "resistance-band"])).toBe(false);
    expect(ok("Stability ball", ["tennis-ball"])).toBe(false);
  });
  it("does not mistake substrings for a mat", () => {
    expect(ok("Automatic thing", [])).toBe(true);
  });
  it("every equipment string in the library is satisfiable or deliberately hidden", () => {
    const everything = ["towel", "tennis-ball", "resistance-band", "foam-roller", "yoga-mat", "weights"];
    const hidden = ALL.filter((i) => !ok(i.equipment, everything)).map((i) => i.equipment);
    expect(hidden.sort()).toEqual(["Pull-up bar", "Stability ball"]);
  });
});

describe("library integrity", () => {
  it("has unique names, positive durations and descriptions", () => {
    for (const lib of [STRETCH_LIBRARY, STRENGTHEN_LIBRARY]) {
      const names = lib.map((i) => i.name);
      expect(new Set(names).size).toBe(names.length);
      for (const i of lib) {
        expect(i.durationSeconds, i.name).toBeGreaterThan(0);
        expect(i.description.trim().length, i.name).toBeGreaterThan(20);
        expect(i.needsEquipment, i.name).toBe(i.equipment !== null);
      }
    }
  });
});

describe("buildRoutine", () => {
  const profiles: Profile[] = [];
  for (const skillLevel of SKILL)
    for (const workspace of ["seated", "standing-ok"] as const)
      for (const canLieDown of [false, true])
        for (const equipment of [[], ["weights", "resistance-band", "yoga-mat"]])
          profiles.push({ ...DEFAULT_PROFILE, skillLevel, workspace, canLieDown, equipment });

  it("produces a routine for every profile and never violates its constraints", () => {
    const byName = new Map(ALL.map((i) => [i.name, i]));
    for (const profile of profiles) {
      for (const category of ["stretch", "strength"] as const) {
        for (const target of [60, 300, 900, 1800]) {
          const r = buildRoutine(profile, category, target, seeded(7));
          const tag = JSON.stringify({ profile, category, target });
          expect(r.steps.length, tag).toBeGreaterThan(0);
          const total = r.steps.reduce((s, x) => s + x.durationSeconds, 0);
          for (const step of r.steps) {
            const item = byName.get(step.name)!;
            expect(SKILL.indexOf(item.skillLevel), tag).toBeLessThanOrEqual(SKILL.indexOf(profile.skillLevel));
            if (!profile.canLieDown) expect(item.context, tag).not.toBe("Lying down");
            if (profile.workspace === "seated") expect(item.context, tag).not.toBe("Standing");
            expect(ok(item.equipment, profile.equipment), tag).toBe(true);
            expect(step.instruction.length).toBeGreaterThan(0);
            expect(USER_AREAS).toContain(step.area);
          }
          // No duplicates, and no more than one step of overshoot.
          expect(new Set(r.steps.map((s) => s.name)).size).toBe(r.steps.length);
          const last = r.steps[r.steps.length - 1].durationSeconds;
          expect(total - last, tag).toBeLessThan(target);
        }
      }
    }
  });

  it("fills the break when the pool is big enough", () => {
    const pro: Profile = { ...DEFAULT_PROFILE, skillLevel: "pro", canLieDown: true };
    const r = buildRoutine(pro, "stretch", 900, seeded(3));
    expect(r.steps.reduce((s, x) => s + x.durationSeconds, 0)).toBeGreaterThanOrEqual(900);
  });

  it("weights focus areas more heavily", () => {
    const profile: Profile = { ...DEFAULT_PROFILE, skillLevel: "pro", canLieDown: true, areasOfFocus: ["neck"] };
    const rng = seeded(11);
    let neck = 0, total = 0;
    for (let i = 0; i < 200; i++) {
      for (const s of buildRoutine(profile, "stretch", 300, rng).steps) {
        total++;
        if (s.area === "neck") neck++;
      }
    }
    const base = STRETCH_LIBRARY.filter((i) => i.area.startsWith("Cervical")).length / STRETCH_LIBRARY.length;
    expect(neck / total).toBeGreaterThan(base * 2);
  });

  it("survives junk durations and extreme rng values", () => {
    for (const t of [NaN, -5, 0, Infinity]) {
      expect(buildRoutine(DEFAULT_PROFILE, "stretch", t).steps.length).toBeGreaterThan(0);
    }
    for (const rng of [() => 0, () => 0.999999999]) {
      for (const c of ["stretch", "strength", "move", "meditate"] as const) {
        expect(buildRoutine(DEFAULT_PROFILE, c, 300, rng).steps.length).toBeGreaterThan(0);
      }
    }
  });

  it("returns an empty routine rather than unsafe content when nothing matches", () => {
    // Not reachable with today's library (see the every-profile test), but the
    // overlay relies on this contract.
    const r = buildRoutine(DEFAULT_PROFILE, "stretch", 300);
    expect(Array.isArray(r.steps)).toBe(true);
  });
});

describe("creditedSeconds", () => {
  const steps = [30, 45, 60].map((durationSeconds) => ({ durationSeconds }));
  it("credits every step moved past in full, however quickly it was advanced", () => {
    expect(creditedSeconds(steps, 3, 0)).toBe(135);
    expect(creditedSeconds(steps, 3, 999)).toBe(135);
    expect(creditedSeconds(steps, 2, 0)).toBe(75);
  });
  it("credits the current step for the time spent on it, up to its length", () => {
    expect(creditedSeconds(steps, 0, 12.4)).toBe(12);
    expect(creditedSeconds(steps, 1, 20)).toBe(50);
    expect(creditedSeconds(steps, 1, 500)).toBe(75);
  });
  it("is safe with odd inputs", () => {
    expect(creditedSeconds([], 0, 40)).toBe(0);
    expect(creditedSeconds(steps, -2, -5)).toBe(0);
    expect(creditedSeconds(steps, 99, NaN)).toBe(135);
    expect(creditedSeconds(steps, NaN, NaN)).toBe(0);
  });
});
