import { createClient } from "@/lib/supabase/server";
import TodosView from "@/components/TodosView";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const { data: todos } = await supabase
    .from("todos")
    .select(`
      id, owner_id, title, description, deadline, priority, position,
      created_at, updated_at, deleted_at,
      owner:profiles!todos_owner_id_fkey(id, display_name),
      checks:todo_checks(user_id, checked_at, profile:profiles(id, display_name))
    `)
    .is("deleted_at", null)
    .order("priority", { ascending: false })
    .order("position", { ascending: true });

  const { data: profile } = user
    ? await supabase.from("profiles").select("*").eq("id", user.id).single()
    : { data: null };

  const { data: badges } = user
    ? await supabase.from("badges").select("*").eq("user_id", user.id)
    : { data: [] };

  const isAdmin = (user?.app_metadata as { role?: string } | null)?.role === "admin";

  return (
    <TodosView
      initialTodos={(todos as any) ?? []}
      currentUserId={user?.id ?? null}
      currentEmail={user?.email ?? null}
      profile={profile as any}
      badges={(badges as any) ?? []}
      isAdmin={isAdmin}
    />
  );
}
