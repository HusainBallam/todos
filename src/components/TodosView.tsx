"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  DndContext,
  PointerSensor,
  TouchSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, verticalListSortingStrategy, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { Plus, User, Flame, ShieldCheck } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import type { Profile, TodoWithChecks, Badge, Priority } from "@/lib/types";
import { createClient } from "@/lib/supabase/client";
import { useSnackbar } from "@/components/Snackbar";
import TodoRow from "@/components/TodoRow";
import FilterBar, { type SortKey, type SortDir } from "@/components/FilterBar";

type Props = {
  initialTodos: TodoWithChecks[];
  currentUserId: string | null;
  currentEmail: string | null;
  profile: Profile | null;
  badges: Badge[];
  isAdmin?: boolean;
};

export default function TodosView({ initialTodos, currentUserId, profile, badges, isAdmin }: Props) {
  const supabase = createClient();
  const { push } = useSnackbar();

  const [todos, setTodos] = useState<TodoWithChecks[]>(initialTodos);
  const [streak, setStreak] = useState(profile?.streak_count ?? 0);
  const [earnedBadges, setEarnedBadges] = useState<Badge[]>(badges);
  const [sortKey, setSortKey] = useState<SortKey>("priority");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [hideChecked, setHideChecked] = useState(false);
  const [newTitle, setNewTitle] = useState("");

  // Realtime: refresh on any change.
  useEffect(() => {
    const ch = supabase
      .channel("todos-feed")
      .on("postgres_changes", { event: "*", schema: "public", table: "todos" }, refresh)
      .on("postgres_changes", { event: "*", schema: "public", table: "todo_checks" }, refresh)
      .subscribe();
    return () => { supabase.removeChannel(ch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refresh = useCallback(async () => {
    const { data } = await supabase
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
    if (data) setTodos(data as unknown as TodoWithChecks[]);
  }, [supabase]);

  const visible = useMemo(() => {
    let list = [...todos];
    if (hideChecked && currentUserId) {
      list = list.filter((t) => !t.checks.some((c) => c.user_id === currentUserId));
    }
    list.sort((a, b) => {
      const cmp = (() => {
        if (sortKey === "priority") return (a.priority - b.priority);
        if (sortKey === "deadline") {
          const av = a.deadline ? new Date(a.deadline).getTime() : Number.POSITIVE_INFINITY;
          const bv = b.deadline ? new Date(b.deadline).getTime() : Number.POSITIVE_INFINITY;
          return av - bv;
        }
        if (sortKey === "created") return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        if (sortKey === "title") return a.title.localeCompare(b.title);
        return a.position - b.position;
      })();
      return sortDir === "asc" ? cmp : -cmp;
    });
    return list;
  }, [todos, hideChecked, currentUserId, sortKey, sortDir]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  async function onDragEnd(ev: DragEndEvent) {
    if (sortKey !== "position") setSortKey("position");
    const { active, over } = ev;
    if (!over || active.id === over.id) return;
    const ids = visible.map((t) => t.id);
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from < 0 || to < 0) return;
    const reordered = arrayMove(visible, from, to);
    setTodos((prev) => {
      const next = [...prev];
      reordered.forEach((t, i) => {
        const idx = next.findIndex((n) => n.id === t.id);
        if (idx >= 0) next[idx] = { ...next[idx], position: i };
      });
      return next;
    });
    // Persist per-row positions only for the user's own rows (RLS protects the rest).
    await Promise.all(
      reordered
        .filter((t) => t.owner_id === currentUserId)
        .map((t, i) => supabase.from("todos").update({ position: i }).eq("id", t.id)),
    );
  }

  async function addTodo() {
    if (!currentUserId) return;
    const title = newTitle.trim();
    if (!title) return;
    setNewTitle("");
    const optimistic: TodoWithChecks = {
      id: `tmp-${Date.now()}`,
      owner_id: currentUserId,
      title,
      description: null,
      deadline: null,
      priority: 0,
      position: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      deleted_at: null,
      checks: [],
      owner: profile ? { id: profile.id, display_name: profile.display_name } : null,
    };
    setTodos((p) => [optimistic, ...p]);
    const { data, error } = await supabase
      .from("todos")
      .insert({ owner_id: currentUserId, title })
      .select(`
        id, owner_id, title, description, deadline, priority, position,
        created_at, updated_at, deleted_at,
        owner:profiles!todos_owner_id_fkey(id, display_name),
        checks:todo_checks(user_id, checked_at, profile:profiles(id, display_name))
      `)
      .single();
    if (error) {
      setTodos((p) => p.filter((t) => t.id !== optimistic.id));
      return;
    }
    setTodos((p) => p.map((t) => (t.id === optimistic.id ? (data as unknown as TodoWithChecks) : t)));
    push({
      message: "Task added",
      undo: async () => {
        await supabase.from("todos").update({ deleted_at: new Date().toISOString() }).eq("id", (data as { id: string }).id);
        setTodos((p) => p.filter((t) => t.id !== (data as { id: string }).id));
      },
      redo: async () => {
        await supabase.from("todos").update({ deleted_at: null }).eq("id", (data as { id: string }).id);
        await refresh();
      },
    });
  }

  async function setPriority(id: string, priority: Priority) {
    const before = todos.find((t) => t.id === id)?.priority ?? 0;
    setTodos((p) => p.map((t) => (t.id === id ? { ...t, priority } : t)));
    const { error } = await supabase.from("todos").update({ priority }).eq("id", id);
    if (error) {
      setTodos((p) => p.map((t) => (t.id === id ? { ...t, priority: before as Priority } : t)));
      return;
    }
    push({
      message: priority === 0 ? "Priority reset" : `Priority set to P${priority}`,
      undo: async () => {
        await supabase.from("todos").update({ priority: before }).eq("id", id);
        setTodos((p) => p.map((t) => (t.id === id ? { ...t, priority: before as Priority } : t)));
      },
      redo: async () => {
        await supabase.from("todos").update({ priority }).eq("id", id);
        setTodos((p) => p.map((t) => (t.id === id ? { ...t, priority } : t)));
      },
    });
  }

  async function deleteTodo(id: string) {
    const t = todos.find((x) => x.id === id);
    if (!t) return;
    // soft-delete so undo can restore it
    setTodos((p) => p.filter((x) => x.id !== id));
    await supabase.from("todos").update({ deleted_at: new Date().toISOString() }).eq("id", id);
    push({
      message: "Task deleted",
      undo: async () => {
        await supabase.from("todos").update({ deleted_at: null }).eq("id", id);
        await refresh();
      },
      redo: async () => {
        await supabase.from("todos").update({ deleted_at: new Date().toISOString() }).eq("id", id);
        setTodos((p) => p.filter((x) => x.id !== id));
      },
    });
  }

  async function toggleCheck(id: string, nowChecked: boolean) {
    if (!currentUserId) return;
    setTodos((p) =>
      p.map((t) => {
        if (t.id !== id) return t;
        const checks = nowChecked
          ? [...t.checks, { user_id: currentUserId, checked_at: new Date().toISOString(), profile: profile ? { id: profile.id, display_name: profile.display_name } : null }]
          : t.checks.filter((c) => c.user_id !== currentUserId);
        return { ...t, checks };
      }),
    );
    if (nowChecked) {
      await supabase.from("todo_checks").insert({ todo_id: id, user_id: currentUserId });
      const { data: bumped } = await supabase.rpc("bump_streak", { p_user: currentUserId });
      if (bumped) {
        const b = bumped as unknown as Profile;
        setStreak(b.streak_count);
        const { data: bs } = await supabase.from("badges").select("*").eq("user_id", currentUserId);
        if (bs) setEarnedBadges(bs as Badge[]);
      }
    } else {
      await supabase.from("todo_checks").delete().eq("todo_id", id).eq("user_id", currentUserId);
    }
    push({
      message: nowChecked ? "Marked done" : "Unchecked",
      undo: () => toggleCheck(id, !nowChecked),
      redo: () => toggleCheck(id, nowChecked),
    });
  }

  return (
    <main className="mx-auto min-h-screen w-full max-w-2xl px-4 py-6 sm:py-10">
      <header className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Todos</h1>
          <p className="text-sm text-white/50">
            {currentUserId ? "Your tasks and the community board." : "Browsing as guest — sign in to add and check items."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {currentUserId ? (
            <>
              <div className="hidden items-center gap-1.5 rounded-full border border-ink-700 bg-ink-800 px-3 py-1.5 text-sm sm:flex">
                <Flame size={14} className="text-flame" />
                <span className="font-medium">{streak}</span>
                <span className="text-white/50">day streak</span>
              </div>
              {earnedBadges.length > 0 && (
                <div className="hidden gap-1 sm:flex">
                  {earnedBadges.slice(0, 3).map((b) => (
                    <span key={b.id} title={b.kind} className="rounded-full border border-ink-700 bg-ink-800 px-2 py-1 text-xs">
                      {b.kind === "spark_3" ? "✨" : b.kind === "blaze_7" ? "🔥" : "🌋"}
                    </span>
                  ))}
                </div>
              )}
              {isAdmin && (
                <Link href="/admin/tracks" className="flex items-center gap-1 rounded-full border border-accent/40 bg-accent/10 px-2.5 py-1.5 text-xs text-accent-soft hover:bg-accent/20" aria-label="Admin">
                  <ShieldCheck size={12} /> Admin
                </Link>
              )}
              <Link href="/profile" className="rounded-full border border-ink-700 bg-ink-800 p-2 hover:border-white/20" aria-label="Profile">
                <User size={16} />
              </Link>
            </>
          ) : (
            <Link href="/auth/login" className="rounded-full bg-accent px-3 py-1.5 text-sm font-medium hover:bg-accent-soft">
              Sign in
            </Link>
          )}
        </div>
      </header>

      <FilterBar
        sortKey={sortKey}
        sortDir={sortDir}
        hideChecked={hideChecked}
        onSortKey={setSortKey}
        onSortDir={setSortDir}
        onToggleHide={() => setHideChecked((v) => !v)}
      />

      {currentUserId && (
        <div className="mt-4 flex items-center gap-2 rounded-2xl border border-ink-700 bg-ink-900 px-3 py-2.5">
          <Plus size={16} className="text-white/40" />
          <input
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addTodo()}
            placeholder="Add a task and press Enter"
            className="w-full bg-transparent text-sm outline-none placeholder:text-white/40"
          />
          <button
            onClick={addTodo}
            disabled={!newTitle.trim()}
            className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
          >
            Add
          </button>
        </div>
      )}

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
        <SortableContext items={visible.map((t) => t.id)} strategy={verticalListSortingStrategy}>
          <ul className="mt-4 space-y-2">
            <AnimatePresence initial={false}>
              {visible.map((t) => (
                <motion.li
                  key={t.id}
                  layout
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -120, transition: { duration: 0.25 } }}
                >
                  <TodoRow
                    todo={t}
                    currentUserId={currentUserId}
                    onToggleCheck={toggleCheck}
                    onSetPriority={setPriority}
                    onDelete={deleteTodo}
                    onUpdate={async (patch) => {
                      setTodos((p) => p.map((x) => (x.id === t.id ? { ...x, ...patch } : x)));
                      await supabase.from("todos").update(patch).eq("id", t.id);
                    }}
                  />
                </motion.li>
              ))}
            </AnimatePresence>
            {visible.length === 0 && (
              <li className="rounded-2xl border border-dashed border-white/10 px-4 py-12 text-center text-sm text-white/40">
                No tasks here yet.
              </li>
            )}
          </ul>
        </SortableContext>
      </DndContext>

      <p className="mt-8 text-center text-xs text-white/30">
        Tip: swipe right on your tasks to bump priority, left to delete. Press Ctrl+Z to undo.
      </p>
    </main>
  );
}
