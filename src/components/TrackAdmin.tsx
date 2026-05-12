"use client";

import { useRef, useState } from "react";
import { Upload, Trash2, Music, Play, Pause } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type DbTrack = {
  id: string;
  title: string;
  subtitle: string | null;
  storage_path: string;
  file_name: string;
  size_bytes: number | null;
  duration_ms: number | null;
  sort_order: number;
  created_at: string;
};

const BUCKET = "tracks";

function formatBytes(b: number | null) {
  if (!b) return "";
  if (b < 1024) return `${b} B`;
  if (b < 1024 * 1024) return `${(b / 1024).toFixed(0)} KB`;
  return `${(b / 1024 / 1024).toFixed(1)} MB`;
}
function formatDuration(ms: number | null) {
  if (!ms) return "";
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export default function TrackAdmin({ initialTracks }: { initialTracks: DbTrack[] }) {
  const supabase = createClient();
  const [tracks, setTracks] = useState<DbTrack[]>(initialTracks);
  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [previewId, setPreviewId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  async function probeDuration(f: File): Promise<number | null> {
    return new Promise((res) => {
      const a = document.createElement("audio");
      a.preload = "metadata";
      a.src = URL.createObjectURL(f);
      a.onloadedmetadata = () => {
        const ms = Number.isFinite(a.duration) ? Math.round(a.duration * 1000) : null;
        URL.revokeObjectURL(a.src);
        res(ms);
      };
      a.onerror = () => res(null);
    });
  }

  function publicUrl(path: string) {
    return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  }

  async function upload() {
    if (!file || !title.trim()) return;
    setBusy(true); setErr(null);
    try {
      const ext = file.name.includes(".") ? file.name.split(".").pop() : "mp3";
      const path = `${crypto.randomUUID()}.${ext}`;
      const { error: upErr } = await supabase.storage.from(BUCKET).upload(path, file, {
        contentType: file.type || "audio/mpeg",
        upsert: false,
      });
      if (upErr) throw upErr;

      const duration_ms = await probeDuration(file);
      const { data, error } = await supabase
        .from("tracks")
        .insert({
          title: title.trim(),
          subtitle: subtitle.trim() || null,
          storage_path: path,
          file_name: file.name,
          mime_type: file.type || null,
          size_bytes: file.size,
          duration_ms,
          sort_order: tracks.length,
        })
        .select("*")
        .single();
      if (error) {
        await supabase.storage.from(BUCKET).remove([path]).catch(() => {});
        throw error;
      }
      setTracks((p) => [...p, data as DbTrack]);
      setTitle(""); setSubtitle(""); setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  }

  async function remove(t: DbTrack) {
    if (!confirm(`Delete "${t.title}"? This removes the audio file too.`)) return;
    setBusy(true); setErr(null);
    try {
      const { error: delErr } = await supabase.from("tracks").delete().eq("id", t.id);
      if (delErr) throw delErr;
      await supabase.storage.from(BUCKET).remove([t.storage_path]);
      setTracks((p) => p.filter((x) => x.id !== t.id));
      if (previewId === t.id) togglePreview(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Delete failed");
    } finally {
      setBusy(false);
    }
  }

  function togglePreview(t: DbTrack | null) {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (!t || previewId === t.id) {
      setPreviewId(null);
      return;
    }
    const a = new Audio(publicUrl(t.storage_path));
    a.volume = 0.6;
    a.play().catch(() => {});
    audioRef.current = a;
    setPreviewId(t.id);
    a.onended = () => {
      setPreviewId((cur) => (cur === t.id ? null : cur));
      audioRef.current = null;
    };
  }

  async function rename(t: DbTrack, patch: Partial<Pick<DbTrack, "title" | "subtitle">>) {
    setTracks((p) => p.map((x) => (x.id === t.id ? { ...x, ...patch } : x)));
    await supabase.from("tracks").update(patch).eq("id", t.id);
  }

  return (
    <div className="space-y-6">
      <section className="rounded-3xl border border-ink-700 bg-ink-900 p-5">
        <div className="mb-3 flex items-center gap-2 text-sm text-white/70">
          <Upload size={14} /> Upload a new track
        </div>
        <div className="space-y-3">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title (e.g. Forest Rain)"
            className="w-full rounded-xl border border-ink-700 bg-ink-800 px-3 py-2.5 text-sm outline-none focus:border-accent"
          />
          <input
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            placeholder="Subtitle (e.g. Soft ambient pad)"
            className="w-full rounded-xl border border-ink-700 bg-ink-800 px-3 py-2.5 text-sm outline-none focus:border-accent"
          />
          <input
            ref={fileInputRef}
            type="file"
            accept="audio/*"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="block w-full text-sm text-white/70 file:mr-3 file:rounded-lg file:border-0 file:bg-ink-800 file:px-3 file:py-2 file:text-sm file:text-white hover:file:bg-ink-700"
          />
          <button
            onClick={upload}
            disabled={busy || !file || !title.trim()}
            className="rounded-xl bg-accent px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            {busy ? "Uploading…" : "Upload"}
          </button>
          {err && <p className="text-sm text-red-400">{err}</p>}
          <p className="text-[11px] text-white/40">
            Files go to the public <code>tracks</code> bucket. Anyone can stream them; only admins can upload or delete.
          </p>
        </div>
      </section>

      <section>
        <h2 className="mb-2 text-sm font-medium text-white/70">{tracks.length} track{tracks.length === 1 ? "" : "s"}</h2>
        {tracks.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-white/40">
            No tracks yet. Upload one above.
          </p>
        ) : (
          <ul className="space-y-2">
            {tracks.map((t) => (
              <li key={t.id} className="flex items-center gap-3 rounded-2xl border border-ink-700 bg-ink-900 px-3 py-2.5">
                <button
                  onClick={() => togglePreview(t)}
                  className="grid h-9 w-9 place-items-center rounded-full border border-ink-700 bg-ink-800 hover:border-white/20"
                  aria-label={previewId === t.id ? "Stop preview" : "Preview"}
                >
                  {previewId === t.id ? <Pause size={14} /> : <Play size={14} />}
                </button>
                <div className="min-w-0 flex-1">
                  <input
                    value={t.title}
                    onChange={(e) => rename(t, { title: e.target.value })}
                    className="block w-full bg-transparent text-sm font-medium outline-none focus:bg-ink-800/40 focus:px-1 focus:rounded"
                  />
                  <input
                    value={t.subtitle ?? ""}
                    onChange={(e) => rename(t, { subtitle: e.target.value })}
                    placeholder="(no subtitle)"
                    className="block w-full bg-transparent text-xs text-white/50 outline-none placeholder:text-white/30 focus:bg-ink-800/40 focus:px-1 focus:rounded"
                  />
                  <div className="mt-0.5 flex gap-2 text-[11px] text-white/30">
                    <Music size={10} className="mt-0.5" />
                    <span>{formatDuration(t.duration_ms)}</span>
                    <span>·</span>
                    <span>{formatBytes(t.size_bytes)}</span>
                    <span>·</span>
                    <span className="truncate">{t.file_name}</span>
                  </div>
                </div>
                <button
                  onClick={() => remove(t)}
                  disabled={busy}
                  className="rounded-full border border-ink-700 bg-ink-800 p-2 hover:border-red-400/40 hover:text-red-300 disabled:opacity-50"
                  aria-label="Delete"
                >
                  <Trash2 size={14} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
