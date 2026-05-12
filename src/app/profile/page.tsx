import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import ProfileClient from "@/components/ProfileClient";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/auth/login?next=/profile");

  const [{ data: profile }, { data: badges }, { count: ownCount }, { count: doneCount }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    supabase.from("badges").select("*").eq("user_id", user.id).order("earned_at", { ascending: false }),
    supabase.from("todos").select("id", { head: true, count: "exact" }).eq("owner_id", user.id).is("deleted_at", null),
    supabase.from("todo_checks").select("todo_id", { head: true, count: "exact" }).eq("user_id", user.id),
  ]);

  return (
    <main className="mx-auto min-h-screen w-full max-w-2xl px-4 py-6 sm:py-10">
      <header className="mb-6 flex items-center justify-between">
        <Link href="/" className="text-sm text-white/60 hover:text-white">← Back</Link>
        <h1 className="text-xl font-semibold">Profile</h1>
        <span />
      </header>
      <ProfileClient
        email={user.email ?? null}
        profile={(profile as any) ?? null}
        badges={(badges as any) ?? []}
        ownCount={ownCount ?? 0}
        doneCount={doneCount ?? 0}
      />
    </main>
  );
}
