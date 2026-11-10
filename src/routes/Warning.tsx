import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { platform } from "../platform";

// Desktop-only: the small always-on-top countdown pill shown before a break.
export default function Warning() {
  const [params] = useSearchParams();
  const parsed = parseInt(params.get("seconds") ?? "", 10);
  const total = Number.isFinite(parsed) && parsed > 0 ? Math.min(parsed, 300) : 10;
  const [remaining, setRemaining] = useState(total);

  useEffect(() => {
    const start = Date.now();
    const id = setInterval(() => {
      const elapsed = Math.floor((Date.now() - start) / 1000);
      const next = Math.max(0, total - elapsed);
      setRemaining(next);
      if (next === 0) {
        clearInterval(id);
        platform.closeWarning();
      }
    }, 200);
    return () => clearInterval(id);
  }, [total]);

  return (
    <div className="fixed inset-0 bg-surface text-text flex items-center px-4 border border-accent/40 rounded-xl overflow-hidden">
      <div className="flex items-center gap-3 w-full">
        <div className="text-2xl">⏰</div>
        <div className="flex flex-col leading-tight">
          <div className="text-[10px] uppercase tracking-widest text-muted">
            Break in
          </div>
          <div className="text-2xl font-mono tabular-nums">{remaining}s</div>
        </div>
      </div>
      <div
        className="absolute bottom-0 left-0 h-0.5 bg-accent transition-all duration-200"
        style={{ width: `${(remaining / total) * 100}%` }}
      />
    </div>
  );
}
