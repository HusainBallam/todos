import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import TimerClient from "@/components/TimerClient";
import type { Track } from "@/lib/music";

export const dynamic = "force-dynamic";

export default async function TimerPage({ params }: { params: { id: string } }) {
  const supabase = createClient();
  const { data: todo } = await supabase
    .from("todos")
    .select("id, title, owner_id, deadline, priority")
    .eq("id", params.id)
    .is("deleted_at", null)
    .single();
  if (!todo) notFound();

  const { data: { user } } = await supabase.auth.getUser();

  const { data: rows } = await supabase
    .from("tracks")
    .select("id, title, subtitle, storage_path")
    .order("sort_order", { ascending: true })
    .order("created_at", { ascending: true });

  const tracks: Track[] = (rows ?? []).map((r) => ({
    id: r.id,
    title: r.title,
    subtitle: r.subtitle,
    storage_path: r.storage_path,
    url: supabase.storage.from("tracks").getPublicUrl(r.storage_path).data.publicUrl,
  }));

  const isAdmin = (user?.app_metadata as { role?: string } | null)?.role === "admin";

  return (
    <main className="mx-auto min-h-screen w-full max-w-xl px-4 py-6 sm:py-10">
      <header className="mb-6 flex items-center justify-between">
        <Link href="/" className="text-sm text-white/60 hover:text-white">← Back</Link>
        <h1 className="text-sm font-medium text-white/70">Focus session</h1>
        <span />
      </header>
      <TimerClient
        todoId={todo.id}
        title={todo.title}
        canComplete={!!user && todo.owner_id === user.id}
        currentUserId={user?.id ?? null}
        tracks={tracks}
        isAdmin={isAdmin}
      />
    </main>
  );
}
