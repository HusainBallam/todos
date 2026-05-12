import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getUserAndRole } from "@/lib/auth";
import TrackAdmin from "@/components/TrackAdmin";

export const dynamic = "force-dynamic";

export default async function AdminTracksPage() {
  const { user, isAdmin } = await getUserAndRole();
  if (!user) redirect("/auth/login?next=/admin/tracks");
  if (!isAdmin) {
    return (
      <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-4 text-center">
        <h1 className="text-xl font-semibold">Admins only</h1>
        <p className="mt-2 text-sm text-white/60">
          You're signed in but your account doesn't have the <code>admin</code> role.
        </p>
        <Link href="/" className="mt-6 rounded-full border border-ink-700 bg-ink-800 px-4 py-2 text-sm hover:border-white/20">
          ← Back to todos
        </Link>
      </main>
    );
  }

  const supabase = createClient();
  const { data: tracks } = await supabase
    .from("tracks")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  return (
    <main className="mx-auto min-h-screen w-full max-w-2xl px-4 py-6 sm:py-10">
      <header className="mb-6 flex items-center justify-between">
        <Link href="/" className="text-sm text-white/60 hover:text-white">← Back</Link>
        <h1 className="text-xl font-semibold">Tracks</h1>
        <span />
      </header>
      <TrackAdmin initialTracks={(tracks as any) ?? []} />
    </main>
  );
}
