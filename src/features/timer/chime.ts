// One shared AudioContext. iOS only lets audio start from a user gesture, so
// the context is created/resumed on the first tap; after that, chimes fired
// from timers (break warning, step changes) are allowed to play.
let ctx: AudioContext | null = null;
let lastChimeAt = 0;

function context(): AudioContext | null {
  if (typeof window === "undefined") return null;
  try {
    if (!ctx) {
      const Ctor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!Ctor) return null;
      ctx = new Ctor();
    }
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  } catch {
    return null;
  }
}

if (typeof window !== "undefined") {
  const unlock = () => context();
  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("keydown", unlock, { passive: true });
}

export function playChime(freq = 660) {
  // Debounce so a freak burst of triggers can't produce overlapping beeps.
  const now = Date.now();
  if (now - lastChimeAt < 1000) return;
  lastChimeAt = now;

  const audio = context();
  if (!audio) return;
  try {
    // Pre-rendered buffer: no scheduled audio events to go wrong if the
    // context is suspended and resumed mid-chime.
    const duration = 0.45;
    const length = Math.floor(audio.sampleRate * duration);
    const buffer = audio.createBuffer(1, length, audio.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      const t = i / audio.sampleRate;
      data[i] = Math.sin(2 * Math.PI * freq * t) * Math.exp(-3 * t) * 0.18;
    }
    const source = audio.createBufferSource();
    source.buffer = buffer;
    source.connect(audio.destination);
    source.start();
  } catch {
    // ignore — chime is best-effort
  }
}
