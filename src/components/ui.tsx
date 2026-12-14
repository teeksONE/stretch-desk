// Small shared building blocks so every screen uses the same controls.
import type { ReactNode } from "react";
import { USER_AREA_LABELS, type UserBodyArea } from "../content/library";
import { EQUIPMENT_OPTIONS } from "../content/equipment";
import { USER_AREAS } from "../content/options";

const selectable = (active: boolean) =>
  active
    ? "bg-accent/15 border-accent text-text"
    : "bg-surface border-border text-muted hover:text-text hover:border-muted/60";

export function Page({ children }: { children: ReactNode }) {
  return (
    <div className="max-w-xl mx-auto px-5 py-7 flex flex-col gap-8 animate-fade-up">
      {children}
    </div>
  );
}

export function Section({
  title,
  hint,
  action,
  children,
}: {
  title: string;
  hint?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section>
      <div className="flex items-baseline justify-between mb-3">
        <h3 className="text-xs font-medium uppercase tracking-widest text-muted">
          {title}
        </h3>
        {action}
      </div>
      {children}
      {hint && <div className="text-xs text-muted mt-2 leading-relaxed">{hint}</div>}
    </section>
  );
}

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`rounded-2xl border border-border bg-surface ${className}`}>
      {children}
    </div>
  );
}

export function Chip({
  active,
  onClick,
  children,
  className = "",
}: {
  active: boolean;
  onClick: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`px-4 py-2 rounded-xl border text-sm transition ${selectable(active)} ${className}`}
    >
      {children}
    </button>
  );
}

export function OptionCard({
  label,
  blurb,
  active,
  onClick,
}: {
  label: string;
  blurb?: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`w-full text-left px-4 py-3 rounded-xl border transition ${selectable(active)}`}
    >
      <div className="flex items-center justify-between gap-3">
        <span className="font-medium text-text">{label}</span>
        <span
          className={`h-4 w-4 shrink-0 rounded-full border flex items-center justify-center text-[10px] ${
            active ? "bg-accent border-accent text-bg" : "border-border"
          }`}
        >
          {active ? "✓" : ""}
        </span>
      </div>
      {blurb && <div className="text-xs text-muted mt-1">{blurb}</div>}
    </button>
  );
}

export function PrimaryButton({
  onClick,
  children,
  className = "",
  disabled,
}: {
  onClick: () => void;
  children: ReactNode;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`px-6 py-3 rounded-xl bg-accent text-bg font-semibold shadow-glow transition hover:brightness-110 active:scale-[0.98] disabled:opacity-40 disabled:shadow-none ${className}`}
    >
      {children}
    </button>
  );
}

export function GhostButton({
  onClick,
  children,
  className = "",
  disabled,
}: {
  onClick: () => void;
  children: ReactNode;
  className?: string;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`px-5 py-3 rounded-xl border border-border bg-surface text-text transition hover:border-muted/60 active:scale-[0.98] disabled:opacity-40 ${className}`}
    >
      {children}
    </button>
  );
}

// Circular progress. `progress` is 0–1; out-of-range and NaN are clamped.
export function ProgressRing({
  progress,
  size,
  stroke = 8,
  color = "#7c9cff",
  children,
}: {
  progress: number;
  size: number;
  stroke?: number;
  color?: string;
  children?: ReactNode;
}) {
  const p = Number.isFinite(progress) ? Math.min(1, Math.max(0, progress)) : 0;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div
      className="relative shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#20242e"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - p)}
          style={{ transition: "stroke-dashoffset 0.6s linear" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        {children}
      </div>
    </div>
  );
}

export function AreaPicker({
  selected,
  onToggle,
  onClear,
}: {
  selected: UserBodyArea[];
  onToggle: (a: UserBodyArea) => void;
  onClear: () => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {/* No specific areas selected is what "Full Body" means. */}
      <Chip active={selected.length === 0} onClick={onClear}>
        Full Body
      </Chip>
      {USER_AREAS.map((a) => (
        <Chip key={a} active={selected.includes(a)} onClick={() => onToggle(a)}>
          {USER_AREA_LABELS[a]}
        </Chip>
      ))}
    </div>
  );
}

export function EquipmentPicker({
  selected,
  onToggle,
  onClear,
}: {
  selected: string[];
  onToggle: (id: string) => void;
  onClear: () => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      <Chip active={selected.length === 0} onClick={onClear}>
        None
      </Chip>
      {EQUIPMENT_OPTIONS.map((eq) => (
        <Chip
          key={eq.id}
          active={selected.includes(eq.id)}
          onClick={() => onToggle(eq.id)}
        >
          {eq.label}
        </Chip>
      ))}
    </div>
  );
}

export function toggleIn<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item];
}
