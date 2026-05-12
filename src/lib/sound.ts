"use client";

let ctx: AudioContext | null = null;
function getCtx() {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor =
      (window as unknown as { AudioContext: typeof AudioContext }).AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  return ctx;
}

/** Soft "ting" — two stacked sine partials with quick decay. */
export function playTing() {
  const ac = getCtx();
  if (!ac) return;
  const now = ac.currentTime;
  const master = ac.createGain();
  master.gain.value = 0.0001;
  master.gain.exponentialRampToValueAtTime(0.4, now + 0.01);
  master.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);
  master.connect(ac.destination);

  for (const [freq, delay, mix] of [
    [1318.5, 0, 1.0], // E6
    [1975.5, 0.02, 0.45], // B6
    [2637.0, 0.04, 0.25], // E7
  ] as const) {
    const osc = ac.createOscillator();
    osc.type = "sine";
    osc.frequency.value = freq;
    const g = ac.createGain();
    g.gain.value = mix;
    osc.connect(g).connect(master);
    osc.start(now + delay);
    osc.stop(now + 1.2);
  }
}
