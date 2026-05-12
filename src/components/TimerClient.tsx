"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Play, Pause, RotateCcw, Check, Music, VolumeX } from "lucide-react";
import Candle from "@/components/Candle";
import { playTing } from "@/lib/sound";
import { startTrack, type Track, type TrackPlayer } from "@/lib/music";
import { createClient } from "@/lib/supabase/client";

const PRESETS = [5, 15, 25, 45];

type Props = {
  todoId: string;
  title: string;
  canComplete: boolean;
  currentUserId: string | null;
  tracks: Track[];
  isAdmin: boolean;
};

export default function TimerClient({ todoId, title, canComplete, currentUserId, tracks, isAdmin }: Props) {
  const [minutes, setMinutes] = useState(25);
  const [running, setRunning] = useState(false);
  const [remaining, setRemaining] = useState(minutes * 60);
  const initial = useRef(minutes * 60);

  const [trackId, setTrackId] = useState<string | null>(null);
  const [volume, setVolume] = useState(0.5);
  const playerRef = useRef<TrackPlayer | null>(null);

  useEffect(() => {
    if (!running) return;
    const i = setInterval(() => {
      setRemaining((r) => {
        if (r <= 1) {
          clearInterval(i);
          setRunning(false);
          playTing();
          return 0;
        }
        return r - 1;
      });
    }, 1000);
    return () => clearInterval(i);
  }, [running]);

  useEffect(() => {
    playerRef.current?.stop();
    playerRef.current = null;
    if (!trackId) return;
    const t = tracks.find((x) => x.id === trackId);
    if (!t) return;
    playerRef.current = startTrack(t.url, volume);
    return () => {
      playerRef.current?.stop();
      playerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trackId]);

  useEffect(() => {
    playerRef.current?.setVolume(volume);
  }, [volume]);

  useEffect(() => {
    if (remaining === 0 && playerRef.current) {
      const p = playerRef.current;
      setTimeout(() => p.stop(), 400);
      playerRef.current = null;
      setTrackId(null);
    }
  }, [remaining]);

  function reset(mins = minutes) {
    setRunning(false);
    setMinutes(mins);
    initial.current = mins * 60;
    setRemaining(mins * 60);
  }

  function start() {
    if (remaining === 0) reset(minutes);
    setRunning(true);
  }

  const progress = useMemo(() => 1 - remaining / Math.max(1, initial.current), [remaining]);
  const mm = String(Math.floor(remaining / 60)).padStart(2, "0");
  const ss = String(remaining % 60).padStart(2, "0");

  async function markDone() {
    if (!currentUserId) return;
    const supabase = createClient();
    await supabase.from("todo_checks").upsert({ todo_id: todoId, user_id: currentUserId });
    await supabase.rpc("bump_streak", { p_user: currentUserId });
    playTing();
  }

  return (
    <div className="space-y-6">
      <div>
        <p className="text-xs uppercase tracking-widest text-white/40">Now focusing on</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight">{title}</h2>
      </div>

      <div className="rounded-3xl border border-ink-700 bg-ink-900 p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between gap-2 text-xs text-white/60">
          <span className="flex items-center gap-2">
            <Music size={14} /> Background music
            <span className="text-white/30">— pick before you start</span>
          </span>
          {isAdmin && (
            <Link href="/admin/tracks" className="rounded-full border border-ink-700 bg-ink-800 px-2.5 py-1 text-[11px] hover:border-white/20">
              Manage tracks
            </Link>
          )}
        </div>

        {tracks.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-white/10 px-4 py-6 text-center text-sm text-white/40">
            No tracks uploaded yet.
            {isAdmin && (
              <>
                {" "}
                <Link href="/admin/tracks" className="text-accent-soft underline-offset-2 hover:underline">
                  Upload one
                </Link>
                .
              </>
            )}
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {tracks.map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTrackId((cur) => (cur === t.id ? null : t.id))}
                  className={`rounded-2xl border px-3 py-2 text-left transition ${
                    trackId === t.id ? "border-accent bg-accent/10" : "border-ink-700 bg-ink-800 hover:border-white/20"
                  }`}
                >
                  <div className="truncate text-sm font-medium">{t.title}</div>
                  {t.subtitle && <div className="truncate text-[11px] text-white/50">{t.subtitle}</div>}
                </button>
              ))}
              <button
                onClick={() => setTrackId(null)}
                className={`flex items-center justify-center gap-2 rounded-2xl border px-3 py-2 text-sm transition ${
                  trackId === null ? "border-white/30 bg-ink-700/40" : "border-ink-700 bg-ink-800 hover:border-white/20"
                }`}
              >
                <VolumeX size={14} /> Silence
              </button>
            </div>
            {trackId && (
              <label className="mt-3 flex items-center gap-3 text-xs text-white/60">
                Volume
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.01}
                  value={volume}
                  onChange={(e) => setVolume(Number(e.target.value))}
                  className="h-1 flex-1 accent-[#7c5cff]"
                  aria-label="Music volume"
                />
                <span className="w-8 text-right tabular-nums text-white/40">{Math.round(volume * 100)}%</span>
              </label>
            )}
          </>
        )}
      </div>

      <div className="flex flex-col items-center rounded-3xl border border-ink-700 bg-ink-900 p-6 sm:p-10">
        <Candle progress={progress} flickering={running && remaining > 0} />
        <motion.div
          key={`${mm}:${ss}`}
          initial={{ scale: 0.96, opacity: 0.6 }}
          animate={{ scale: 1, opacity: 1 }}
          className="mt-6 font-mono text-5xl tracking-tight tabular-nums sm:text-6xl"
        >
          {mm}:{ss}
        </motion.div>
        <p className="mt-1 text-xs text-white/40">
          {remaining === 0 ? "Time's up — well done." : running ? "Stay with it." : "Pick a length and begin."}
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {PRESETS.map((m) => (
            <button
              key={m}
              onClick={() => reset(m)}
              className={`rounded-full border px-3 py-1.5 text-xs transition ${
                minutes === m && !running ? "border-accent bg-accent text-white" : "border-ink-700 bg-ink-800 hover:border-white/20"
              }`}
            >
              {m} min
            </button>
          ))}
        </div>

        <div className="mt-5 flex items-center gap-2">
          {running ? (
            <button
              onClick={() => setRunning(false)}
              className="flex items-center gap-2 rounded-full border border-ink-700 bg-ink-800 px-4 py-2 text-sm hover:border-white/20"
            >
              <Pause size={14} /> Pause
            </button>
          ) : (
            <button
              onClick={start}
              className="flex items-center gap-2 rounded-full bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-soft"
            >
              <Play size={14} /> {remaining === initial.current ? "Start" : "Resume"}
            </button>
          )}
          <button
            onClick={() => reset()}
            className="flex items-center gap-2 rounded-full border border-ink-700 bg-ink-800 px-4 py-2 text-sm hover:border-white/20"
          >
            <RotateCcw size={14} /> Reset
          </button>
          {canComplete && (
            <button
              onClick={markDone}
              className="flex items-center gap-2 rounded-full border border-emerald-400/40 bg-emerald-400/10 px-4 py-2 text-sm text-emerald-300 hover:bg-emerald-400/20"
            >
              <Check size={14} /> Mark done
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
