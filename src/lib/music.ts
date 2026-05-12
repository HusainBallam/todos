"use client";

/**
 * File-based looping player with smooth fade-in/out.
 * Tracks are streamed from Supabase Storage via their public URL.
 */

export type Track = {
  id: string;
  title: string;
  subtitle: string | null;
  storage_path: string;
  url: string;
};

export interface TrackPlayer {
  setVolume(v: number): void;
  stop(): void;
}

function rampVolume(audio: HTMLAudioElement, target: number, ms: number) {
  const start = audio.volume;
  const startedAt = performance.now();
  const clamped = Math.max(0, Math.min(1, target));
  const tick = (now: number) => {
    const t = Math.min(1, (now - startedAt) / ms);
    audio.volume = start + (clamped - start) * t;
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

export function startTrack(url: string, volume = 0.5): TrackPlayer {
  const audio = new Audio(url);
  audio.loop = true;
  audio.preload = "auto";
  audio.crossOrigin = "anonymous";
  audio.volume = 0;

  // play() returns a Promise; ignore failures (e.g. autoplay block) silently —
  // the user gesture that picked the track is what unblocks it on most browsers.
  audio.play().catch(() => {});
  rampVolume(audio, volume, 600);

  return {
    setVolume(v) {
      rampVolume(audio, v, 200);
    },
    stop() {
      rampVolume(audio, 0, 500);
      setTimeout(() => {
        audio.pause();
        audio.src = "";
        audio.load();
      }, 550);
    },
  };
}
