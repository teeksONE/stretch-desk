import { useTimer } from "../features/timer/timerStore";
import {
  areaCoverage,
  categorySplit,
  computeStats,
  feelingTrend,
  formatMinutes,
  recordMinutes,
  weekSeries,
} from "../features/timer/stats";
import { USER_AREA_LABELS } from "../content/library";
import { CATEGORIES, FEELINGS, USER_AREAS, categoryInfo } from "../content/options";
import { Card, Page, ProgressRing, Section } from "../components/ui";

function StatTile({ value, label }: { value: string; label: string }) {
  return (
    <Card className="flex flex-col items-center justify-center px-2 py-4">
      <div className="text-2xl font-semibold tabular-nums">{value}</div>
      <div className="mt-1 text-center text-[11px] uppercase tracking-wide text-muted">
        {label}
      </div>
    </Card>
  );
}

function formatWhen(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    weekday: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default function Progress() {
  const history = useTimer((s) => s.history);
  const dailyGoal = useTimer((s) => s.dailyGoal);
  const focus = useTimer((s) => s.profile.areasOfFocus);

  const stats = computeStats(history);
  const week = weekSeries(history);
  const maxMinutes = Math.max(1, ...week.map((d) => d.minutes));
  const coverage = areaCoverage(history);
  const maxCoverage = Math.max(1, ...Object.values(coverage));
  const anyCoverage = Object.values(coverage).some((n) => n > 0);
  const split = categorySplit(history);
  const feeling = feelingTrend(history);
  const recent = history.slice(-6).reverse();

  // Focus areas the user asked for but hasn't worked this week.
  const neglected = focus.filter((a) => coverage[a] === 0);
  const feelingFace =
    feeling.average === null
      ? null
      : FEELINGS[Math.round(feeling.average) - 1];
  const delta =
    feeling.average !== null && feeling.previous !== null
      ? feeling.average - feeling.previous
      : null;

  return (
    <Page>
      <Card className="flex items-center gap-5 p-5">
        <ProgressRing
          progress={stats.today / dailyGoal}
          size={92}
          stroke={8}
          color={stats.today >= dailyGoal ? "#5fd6a4" : "#7c9cff"}
        >
          <div className="text-xl font-semibold tabular-nums">
            {stats.today}/{dailyGoal}
          </div>
        </ProgressRing>
        <div>
          <div className="font-semibold">
            {stats.today >= dailyGoal
              ? "Daily goal reached 🎉"
              : stats.today === 0
                ? "No breaks yet today"
                : `${dailyGoal - stats.today} more to hit today's goal`}
          </div>
          <div className="text-sm text-muted mt-1">
            {stats.currentStreak > 0
              ? `🔥 ${stats.currentStreak}-day streak — best ${stats.bestStreak}`
              : "Complete a break to start a streak."}
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <StatTile value={`${stats.currentStreak}`} label="day streak" />
        <StatTile value={`${stats.thisWeek}`} label="breaks · 7 days" />
        <StatTile value={formatMinutes(stats.weekMinutes)} label="moved · 7 days" />
        <StatTile value={formatMinutes(stats.totalMinutes)} label="moved all-time" />
      </div>

      <Section title="Minutes moved — last 7 days">
        <Card className="p-4">
          <div className="flex items-end gap-2 h-32">
            {week.map((d) => (
              <div
                key={d.key}
                className="group flex-1 h-full flex flex-col items-center justify-end gap-1"
                title={`${d.label}: ${d.minutes} min across ${d.breaks} break${d.breaks === 1 ? "" : "s"}`}
              >
                <div className="text-[11px] tabular-nums text-muted opacity-0 group-hover:opacity-100 transition">
                  {d.minutes}m
                </div>
                <div
                  className={`w-full max-w-[28px] rounded-t transition-all ${
                    d.minutes === 0
                      ? "bg-raised"
                      : d.isToday
                        ? "bg-accent"
                        : "bg-accent/55 group-hover:bg-accent"
                  }`}
                  style={{
                    height: d.minutes === 0 ? 2 : `${Math.max(6, (d.minutes / maxMinutes) * 80)}%`,
                  }}
                />
              </div>
            ))}
          </div>
          <div className="flex gap-2 mt-2">
            {week.map((d) => (
              <div
                key={d.key}
                className={`flex-1 text-center text-[11px] ${
                  d.isToday ? "text-text font-medium" : "text-muted"
                }`}
              >
                {d.label}
              </div>
            ))}
          </div>
        </Card>
      </Section>

      <Section
        title="Body coverage — last 7 days"
        hint={
          neglected.length > 0
            ? `You asked to focus on ${neglected
                .map((a) => USER_AREA_LABELS[a].toLowerCase())
                .join(", ")} but ${neglected.length === 1 ? "it hasn't" : "they haven't"} come up this week — try a Stretch or Strength break.`
            : "Breaks where each area was worked. Stretch and Strength routines count here."
        }
      >
        <Card className="p-4 flex flex-col gap-2.5">
          {anyCoverage ? (
            USER_AREAS.map((a) => (
              <div key={a} className="flex items-center gap-3 text-sm">
                <div className="w-20 text-muted">
                  {USER_AREA_LABELS[a]}
                  {focus.includes(a) && <span className="text-accent"> •</span>}
                </div>
                <div className="flex-1 h-2 rounded-full bg-raised overflow-hidden">
                  <div
                    className="h-full rounded-full bg-accent transition-all"
                    style={{ width: `${(coverage[a] / maxCoverage) * 100}%` }}
                  />
                </div>
                <div className="w-6 text-right tabular-nums text-muted">
                  {coverage[a]}
                </div>
              </div>
            ))
          ) : (
            <div className="text-sm text-muted">
              Complete a Stretch or Strength break to see which parts of your
              body you've been looking after.
            </div>
          )}
          {anyCoverage && focus.length > 0 && (
            <div className="text-[11px] text-muted">
              <span className="text-accent">•</span> your focus areas
            </div>
          )}
        </Card>
      </Section>

      <Section title="How you've been feeling">
        <Card className="p-4 flex items-center gap-4">
          {feelingFace ? (
            <>
              <div className="text-4xl">{feelingFace.emoji}</div>
              <div>
                <div className="font-semibold">
                  Mostly {feelingFace.label.toLowerCase()} ·{" "}
                  <span className="tabular-nums">{feeling.average!.toFixed(1)}</span>
                  <span className="text-muted font-normal"> / 5</span>
                </div>
                <div className="text-sm text-muted">
                  From {feeling.count} check-in{feeling.count === 1 ? "" : "s"} this week
                  {delta !== null &&
                    Math.abs(delta) >= 0.1 &&
                    ` · ${delta > 0 ? "▲" : "▼"} ${Math.abs(delta).toFixed(1)} vs last week`}
                </div>
              </div>
            </>
          ) : (
            <div className="text-sm text-muted">
              After each break you can log how your body feels. Your weekly
              trend shows up here.
            </div>
          )}
        </Card>
      </Section>

      <Section title="Break mix — last 7 days">
        <div className="grid grid-cols-4 gap-2">
          {CATEGORIES.map((c) => (
            <Card key={c.id} className="flex flex-col items-center py-3">
              <div className="text-xl">{c.emoji}</div>
              <div className="text-lg font-semibold tabular-nums">{split[c.id]}</div>
              <div className="text-[11px] text-muted">{c.label}</div>
            </Card>
          ))}
        </div>
      </Section>

      {recent.length > 0 && (
        <Section title="Recent activity">
          <Card className="divide-y divide-border">
            {recent.map((r, i) => {
              const c = categoryInfo(r.category);
              return (
                <div key={`${r.at}-${i}`} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                  <span className="text-lg">{c.emoji}</span>
                  <div className="flex-1">
                    <div className={r.completed ? "" : "text-muted"}>
                      {c.label}
                      {!r.completed && " · skipped"}
                    </div>
                    <div className="text-[11px] text-muted">{formatWhen(r.at)}</div>
                  </div>
                  {r.completed && r.feeling && (
                    <span title={FEELINGS[r.feeling - 1]?.label}>
                      {FEELINGS[r.feeling - 1]?.emoji}
                    </span>
                  )}
                  {r.completed && (
                    <span className="tabular-nums text-muted">
                      {formatMinutes(recordMinutes(r))}
                    </span>
                  )}
                </div>
              );
            })}
          </Card>
        </Section>
      )}
    </Page>
  );
}
