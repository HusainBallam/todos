"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Flame, LogOut, Award } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { Badge, Profile } from "@/lib/types";

type Props = {
  email: string | null;
  profile: Profile | null;
  badges: Badge[];
  ownCount: number;
  doneCount: number;
};

const BADGE_INFO: Record<string, { emoji: string; label: string; sub: string }> = {
  spark_3: { emoji: "✨", label: "Spark", sub: "3-day streak" },
  blaze_7: { emoji: "🔥", label: "Blaze", sub: "7-day streak" },
  inferno_30: { emoji: "🌋", label: "Inferno", sub: "30-day streak" },
};

export default function ProfileClient({ email, profile, badges, ownCount, doneCount }: Props) {
  const router = useRouter();
  const supabase = createClient();
  const [name, setName] = useState(profile?.display_name ?? "");
  const [busy, setBusy] = useState(false);

  async function save() {
    if (!profile) return;
    setBusy(true);
    await supabase.from("profiles").update({ display_name: name.trim() || null }).eq("id", profile.id);
    setBusy(false);
    router.refresh();
  }

  async function signOut() {
    await supabase.auth.signOut();
    router.replace("/");
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <div className="rounded-3xl border border-ink-700 bg-ink-900 p-5">
        <div className="flex items-center gap-4">
          <div className="grid h-14 w-14 place-items-center rounded-full bg-accent text-2xl font-semibold text-white">
            {(name || email || "?").slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={save}
              placeholder="Your name"
              className="block w-full rounded-md bg-transparent text-lg font-semibold outline-none focus:bg-ink-800"
            />
            <p className="truncate text-sm text-white/50">{email}</p>
          </div>
          <button
            onClick={signOut}
            disabled={busy}
            className="flex items-center gap-1.5 rounded-full border border-ink-700 bg-ink-800 px-3 py-1.5 text-xs hover:border-red-400/40 hover:text-red-300"
          >
            <LogOut size={12} /> Sign out
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <Stat label="Streak" value={`${profile?.streak_count ?? 0}`} icon={<Flame size={14} className="text-flame" />} />
        <Stat label="Best" value={`${profile?.longest_streak ?? 0}`} />
        <Stat label="Done" value={`${doneCount}`} />
      </div>

      <div className="rounded-3xl border border-ink-700 bg-ink-900 p-5">
        <div className="mb-3 flex items-center gap-2 text-sm text-white/70">
          <Award size={14} /> Badges
        </div>
        {badges.length === 0 ? (
          <p className="text-sm text-white/40">Complete tasks daily to start earning badges.</p>
        ) : (
          <ul className="grid grid-cols-3 gap-2">
            {badges.map((b) => {
              const info = BADGE_INFO[b.kind] ?? { emoji: "🏅", label: b.kind, sub: "" };
              return (
                <li key={b.id} className="rounded-2xl border border-ink-700 bg-ink-800 p-3 text-center">
                  <div className="text-3xl">{info.emoji}</div>
                  <div className="mt-1 text-sm font-medium">{info.label}</div>
                  <div className="text-xs text-white/40">{info.sub}</div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <p className="text-center text-xs text-white/30">{ownCount} active task{ownCount === 1 ? "" : "s"} you own.</p>
    </div>
  );
}

function Stat({ label, value, icon }: { label: string; value: string; icon?: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-ink-700 bg-ink-900 p-3 text-center">
      <div className="flex items-center justify-center gap-1 text-xs text-white/50">
        {icon} {label}
      </div>
      <div className="mt-1 text-2xl font-semibold">{value}</div>
    </div>
  );
}
