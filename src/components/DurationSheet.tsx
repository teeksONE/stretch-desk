import { useEffect, useState } from "react";
import { GhostButton, PrimaryButton } from "./ui";

// A small modal for picking any whole number of minutes in a range: type it,
// step it with − / +, or drag the slider. Nothing changes until "Set".
export function DurationSheet({
  title,
  hint,
  minutes,
  min,
  max,
  onSave,
  onClose,
}: {
  title: string;
  hint?: string;
  minutes: number;
  min: number;
  max: number;
  onSave: (minutes: number) => void;
  onClose: () => void;
}) {
  const clamp = (n: number) => Math.min(max, Math.max(min, Math.round(n)));
  const [value, setValue] = useState(() => clamp(minutes));
  // Kept separately so the field can be empty or out of range mid-edit.
  const [text, setText] = useState(() => String(clamp(minutes)));

  const set = (n: number) => {
    const v = clamp(n);
    setValue(v);
    setText(String(v));
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const stepButton =
    "h-12 w-12 shrink-0 rounded-full border border-border bg-raised text-2xl leading-none transition hover:border-muted/60 active:scale-95 disabled:opacity-30";

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl border border-border bg-surface px-6 pt-6 pb-6 pb-safe-sheet animate-fade-up"
      >
        <h3 className="text-lg font-semibold">{title}</h3>
        {hint && <p className="text-xs text-muted mt-1 leading-relaxed">{hint}</p>}

        <div className="flex items-center justify-center gap-5 mt-6">
          <button
            aria-label="One minute less"
            className={stepButton}
            disabled={value <= min}
            onClick={() => set(value - 1)}
          >
            −
          </button>
          <label className="flex items-baseline gap-2">
            <input
              aria-label={`${title} in minutes`}
              inputMode="numeric"
              pattern="[0-9]*"
              value={text}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, "").slice(0, 3);
                setText(digits);
                if (digits) setValue(clamp(parseInt(digits, 10)));
              }}
              onBlur={() => setText(String(value))}
              onFocus={(e) => e.target.select()}
              // `big-input` opts out of the global 16px rule for form fields.
              className="big-input w-28 bg-transparent text-center text-5xl font-mono tabular-nums outline-none border-b border-border focus:border-accent"
            />
            <span className="text-sm text-muted">min</span>
          </label>
          <button
            aria-label="One minute more"
            className={stepButton}
            disabled={value >= max}
            onClick={() => set(value + 1)}
          >
            +
          </button>
        </div>

        <input
          type="range"
          aria-label={`${title} slider`}
          min={min}
          max={max}
          step={1}
          value={value}
          onChange={(e) => set(Number(e.target.value))}
          className="w-full mt-6 accent-accent"
        />
        <div className="flex justify-between text-[11px] text-muted mt-1">
          <span>{min} min</span>
          <span>{max} min</span>
        </div>

        <div className="flex gap-3 mt-6">
          <GhostButton onClick={onClose} className="flex-1">
            Cancel
          </GhostButton>
          <PrimaryButton
            onClick={() => {
              onSave(value);
              onClose();
            }}
            className="flex-1"
          >
            Set {value} min
          </PrimaryButton>
        </div>
      </div>
    </div>
  );
}
