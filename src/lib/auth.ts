import { createClient } from "@/lib/supabase/server";

export async function getUserAndRole() {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const role = (user?.app_metadata as { role?: string } | null)?.role ?? null;
  return { user, role, isAdmin: role === "admin" };
}
