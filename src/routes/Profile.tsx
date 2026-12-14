import { Link } from "react-router-dom";
import { useTimer } from "../features/timer/timerStore";
import { SKILL_OPTIONS, SPACE_OPTIONS, spaceOf } from "../content/options";
import {
  AreaPicker,
  EquipmentPicker,
  OptionCard,
  Page,
  Section,
  toggleIn,
} from "../components/ui";

export default function Profile() {
  const profile = useTimer((s) => s.profile);
  const updateProfile = useTimer((s) => s.updateProfile);

  return (
    <Page>
      <div className="flex items-baseline justify-between">
        <div>
          <h2 className="text-lg font-semibold">Profile</h2>
          <p className="text-xs text-muted mt-1">
            Every break is built from these answers.
          </p>
        </div>
        <Link
          to="/onboarding"
          className="text-xs text-muted hover:text-text underline underline-offset-2"
        >
          Re-take onboarding
        </Link>
      </div>

      <Section title="Workout space">
        <div className="flex flex-col gap-2">
          {SPACE_OPTIONS.map((o) => (
            <OptionCard
              key={o.id}
              label={o.label}
              blurb={o.blurb}
              active={spaceOf(profile) === o.id}
              onClick={() =>
                updateProfile({ workspace: o.workspace, canLieDown: o.canLieDown })
              }
            />
          ))}
        </div>
      </Section>

      <Section title="Skill level">
        <div className="flex flex-col gap-2">
          {SKILL_OPTIONS.map((s) => (
            <OptionCard
              key={s.id}
              label={s.label}
              blurb={s.blurb}
              active={profile.skillLevel === s.id}
              onClick={() => updateProfile({ skillLevel: s.id })}
            />
          ))}
        </div>
      </Section>

      <Section
        title="Areas of focus"
        hint={
          profile.areasOfFocus.length === 0
            ? "Full Body gives balanced sessions across every area."
            : "Breaks prioritise these and round out with full-body work."
        }
      >
        <AreaPicker
          selected={profile.areasOfFocus}
          onToggle={(a) =>
            updateProfile({ areasOfFocus: toggleIn(profile.areasOfFocus, a) })
          }
          onClear={() => updateProfile({ areasOfFocus: [] })}
        />
      </Section>

      <Section
        title="Equipment"
        hint="Exercises needing equipment you don't have are filtered out."
      >
        <EquipmentPicker
          selected={profile.equipment}
          onToggle={(id) =>
            updateProfile({ equipment: toggleIn(profile.equipment, id) })
          }
          onClear={() => updateProfile({ equipment: [] })}
        />
      </Section>
    </Page>
  );
}
