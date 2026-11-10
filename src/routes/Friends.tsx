import { useMemo, useState } from "react";
import { useTimer } from "../features/timer/timerStore";
import {
  MAX_NAME_LENGTH,
  buildLeaderboard,
  buildSnapshot,
  decodeSnapshot,
  encodeSnapshot,
  shareText,
  type Metric,
} from "../features/social/share";
import { formatMinutes } from "../features/timer/stats";
import { Card, Chip, GhostButton, Page, PrimaryButton, Section } from "../components/ui";

const METRICS: { id: Metric; label: string; format: (n: number) => string }[] = [
  { id: "weekMinutes", label: "Minutes", format: formatMinutes },
  { id: "weekBreaks", label: "Breaks", format: (n) => `${n}` },
  { id: "streak", label: "Streak", format: (n) => `${n}d` },
];

function ago(iso: string): string {
  const days = Math.floor((Date.now() - Date.parse(iso)) / 86_400_000);
  if (days <= 0) return "today";
  return days === 1 ? "yesterday" : `${days} days ago`;
}

async function copy(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

export default function Friends() {
  const uid = useTimer((s) => s.uid);
  const displayName = useTimer((s) => s.displayName);
  const history = useTimer((s) => s.history);
  const friends = useTimer((s) => s.friends);
  const setDisplayName = useTimer((s) => s.setDisplayName);
  const upsertFriend = useTimer((s) => s.upsertFriend);
  const removeFriend = useTimer((s) => s.removeFriend);

  const [metric, setMetric] = useState<Metric>("weekMinutes");
  const [nameDraft, setNameDraft] = useState(displayName);
  const [paste, setPaste] = useState("");
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [copied, setCopied] = useState<"code" | "summary" | null>(null);

  const me = useMemo(
    () => buildSnapshot(uid, displayName || "You", history),
    [uid, displayName, history],
  );
  const code = useMemo(() => encodeSnapshot(me), [me]);
  const rows = buildLeaderboard(me, friends, metric);
  const top = Math.max(1, ...rows.map((r) => r[metric]));
  const fmt = METRICS.find((m) => m.id === metric)!.format;

  const flash = (what: "code" | "summary") => {
    setCopied(what);
    setTimeout(() => setCopied(null), 1800);
  };

  const copyCode = async () => {
    if (await copy(code)) flash("code");
    else setNotice({ ok: false, text: "Couldn't copy automatically — select the code and copy it by hand." });
  };

  const shareSummary = async () => {
    const text = shareText(me);
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ text });
        return;
      } catch {
        // cancelled or unsupported — fall through to copying
      }
    }
    if (await copy(text)) flash("summary");
  };

  const addFriend = () => {
    const result = decodeSnapshot(paste);
    if (!result.ok) {
      setNotice({ ok: false, text: result.error });
      return;
    }
    if (result.snapshot.uid === uid) {
      setNotice({ ok: false, text: "That's your own code — send it to a friend instead." });
      return;
    }
    const existing = friends.find((f) => f.uid === result.snapshot.uid);
    if (existing && Date.parse(existing.at) > Date.parse(result.snapshot.at)) {
      setNotice({ ok: false, text: `You already have a newer update from ${existing.name}.` });
      return;
    }
    upsertFriend(result.snapshot);
    setPaste("");
    setNotice({
      ok: true,
      text: existing
        ? `Updated ${result.snapshot.name}'s numbers.`
        : `${result.snapshot.name} added to your leaderboard.`,
    });
  };

  return (
    <Page>
      <Section
        title="Leaderboard — last 7 days"
        action={
          <div className="flex gap-1">
            {METRICS.map((m) => (
              <button
                key={m.id}
                onClick={() => setMetric(m.id)}
                aria-pressed={metric === m.id}
                className={`px-2.5 py-1 rounded-lg text-xs transition ${
                  metric === m.id ? "bg-raised text-text" : "text-muted hover:text-text"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        }
        hint={
          friends.length === 0
            ? "It's just you so far. Swap share codes with a colleague to see how your week compares."
            : "Friends' numbers are as of their latest code. Ask for a fresh one to update."
        }
      >
        <Card className="divide-y divide-border">
          {rows.map((r) => (
            <div
              key={r.uid}
              className={`group flex items-center gap-3 px-4 py-3 ${r.stale ? "opacity-55" : ""}`}
            >
              <div className="w-5 text-sm tabular-nums text-muted">{r.rank}</div>
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline gap-2">
                  <span className="truncate font-medium">{r.name}</span>
                  {r.isYou ? (
                    <span className="text-[10px] uppercase tracking-wide text-accent">you</span>
                  ) : (
                    <span className="text-[11px] text-muted shrink-0">
                      {r.stale ? "out of date · " : ""}
                      {ago(r.at)}
                    </span>
                  )}
                </div>
                <div className="mt-1.5 h-1.5 rounded-full bg-raised overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${r.isYou ? "bg-accent" : "bg-muted/60"}`}
                    style={{ width: `${(r[metric] / top) * 100}%` }}
                  />
                </div>
              </div>
              <div className="w-20 text-right font-semibold tabular-nums whitespace-nowrap">
                {fmt(r[metric])}
              </div>
              {!r.isYou && (
                <button
                  onClick={() => removeFriend(r.uid)}
                  aria-label={`Remove ${r.name}`}
                  className="text-muted hover:text-text text-sm px-1"
                >
                  ✕
                </button>
              )}
            </div>
          ))}
        </Card>
      </Section>

      <Section
        title="Share your week"
        hint="A share code contains only your display name and the totals shown above — never your break history or profile."
      >
        <Card className="p-4 flex flex-col gap-3">
          <label className="text-xs text-muted" htmlFor="display-name">
            Display name
          </label>
          <input
            id="display-name"
            value={nameDraft}
            maxLength={MAX_NAME_LENGTH}
            placeholder="What should friends see?"
            onChange={(e) => setNameDraft(e.target.value)}
            onBlur={() => setDisplayName(nameDraft)}
            className="-mt-1 px-3 py-2 rounded-xl bg-bg border border-border text-sm placeholder:text-muted/60"
          />
          <textarea
            readOnly
            value={code}
            rows={2}
            aria-label="Your share code"
            onFocus={(e) => e.currentTarget.select()}
            className="px-3 py-2 rounded-xl bg-bg border border-border text-xs font-mono text-muted break-all resize-none"
          />
          <div className="flex flex-wrap gap-2">
            <PrimaryButton onClick={copyCode} className="py-2 text-sm" disabled={!displayName}>
              {copied === "code" ? "Copied ✓" : "Copy share code"}
            </PrimaryButton>
            <GhostButton onClick={shareSummary} className="py-2 text-sm">
              {copied === "summary" ? "Copied ✓" : "Share summary"}
            </GhostButton>
          </div>
          {!displayName && (
            <div className="text-xs text-muted">Add a display name to share your code.</div>
          )}
        </Card>
      </Section>

      <Section title="Add a friend">
        <Card className="p-4 flex flex-col gap-3">
          <textarea
            value={paste}
            onChange={(e) => {
              setPaste(e.target.value);
              setNotice(null);
            }}
            rows={2}
            placeholder="Paste a friend's share code (starts with SD1-)"
            aria-label="Friend's share code"
            className="px-3 py-2 rounded-xl bg-bg border border-border text-xs font-mono break-all resize-none placeholder:text-muted/60 placeholder:font-sans"
          />
          <div className="flex items-center gap-3">
            <Chip active={false} onClick={addFriend}>
              Add to leaderboard
            </Chip>
            {notice && (
              <div role="status" className={`text-xs ${notice.ok ? "text-good" : "text-muted"}`}>
                {notice.text}
              </div>
            )}
          </div>
        </Card>
      </Section>
    </Page>
  );
}
