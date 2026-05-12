"use client";

import Link from "next/link";
import { useState } from "react";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { motion, AnimatePresence, useMotionValue, useTransform } from "framer-motion";
import { GripVertical, Trash2, Flag, Clock, ChevronDown, Play } from "lucide-react";
import type { Priority, TodoWithChecks } from "@/lib/types";
import { playTing } from "@/lib/sound";

type Props = {
  todo: TodoWithChecks;
  currentUserId: string | null;
  onToggleCheck: (id: string, nowChecked: boolean) => void;
  onSetPriority: (id: string, p: Priority) => void;
  onDelete: (id: string) => void;
  onUpdate: (patch: Partial<{ title: string; description: string | null; deadline: string | null }>) => void;
};

const PRIORITY_LABEL = ["—", "P1", "P2", "P3"] as const;
const PRIORITY_COLOR = ["text-white/40", "text-amber-300", "text-orange-400", "text-red-400"] as const;

function fmtDeadline(iso: string | null) {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const today = new Date();
  const sameDay =
    d.getFullYear() === today.getFullYear() &&
    d.getMonth() === today.getMonth() &&
    d.getDate() === today.getDate();
  return sameDay
    ? d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })
    : d.toLocaleDateString([], { month: "short", day: "numeric" });
}

export default function TodoRow({ todo, currentUserId, onToggleCheck, onSetPriority, onDelete, onUpdate }: Props) {
  const isOwner = currentUserId === todo.owner_id;
  const isGuest = !currentUserId;
  const checkedByMe = !!currentUserId && todo.checks.some((c) => c.user_id === currentUserId);
  const [expanded, setExpanded] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(todo.title);

  const sortable = useSortable({ id: todo.id, disabled: !isOwner });
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = sortable;

  const x = useMotionValue(0);
  const bgOpacity = useTransform(x, [-160, 0, 160], [1, 0, 1]);
  const leftHint = useTransform(x, [-160, -40, 0], [1, 0.6, 0]);
  const rightHint = useTransform(x, [0, 40, 160], [0, 0.6, 1]);

  function commitTitle() {
    const v = draftTitle.trim();
    setEditing(false);
    if (!v || v === todo.title) return;
    onUpdate({ title: v });
  }

  function onCheckboxClick() {
    if (isGuest) return;
    const next = !checkedByMe;
    if (next) {
      playTing();
      // little haptic on supported devices
      if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.(10);
    }
    onToggleCheck(todo.id, next);
  }

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        zIndex: isDragging ? 10 : 0,
      }}
      className="relative"
    >
      {/* Swipe action backgrounds */}
      <motion.div
        style={{ opacity: leftHint }}
        className="absolute inset-0 flex items-center justify-end rounded-2xl bg-red-500/15 px-5 text-red-300"
      >
        <Trash2 size={18} />
      </motion.div>
      <motion.div
        style={{ opacity: rightHint }}
        className="absolute inset-0 flex items-center justify-start rounded-2xl bg-accent/15 px-5 text-accent-soft"
      >
        <Flag size={18} />
      </motion.div>

      <motion.div
        drag={isOwner ? "x" : false}
        dragDirectionLock
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.6}
        style={{ x, backgroundColor: isDragging ? "rgba(124,92,255,0.06)" : undefined }}
        onDragEnd={(_, info) => {
          if (!isOwner) return;
          const dx = info.offset.x;
          if (dx <= -120) {
            onDelete(todo.id);
          } else if (dx >= 80) {
            const next: Priority = (((todo.priority + 1) % 4) as Priority);
            onSetPriority(todo.id, next);
          }
          x.set(0);
        }}
        className={`swipeable relative flex items-center gap-3 rounded-2xl border border-ink-700 bg-ink-900 px-3 py-3 ${
          checkedByMe ? "opacity-70" : ""
        }`}
      >
        <motion.div style={{ opacity: bgOpacity }} className="pointer-events-none absolute inset-0 rounded-2xl" />

        {isOwner ? (
          <button
            {...attributes}
            {...listeners}
            aria-label="Drag to reorder"
            className="cursor-grab touch-none p-1 text-white/30 hover:text-white/60"
          >
            <GripVertical size={16} />
          </button>
        ) : (
          <span className="w-6" />
        )}

        <button
          onClick={onCheckboxClick}
          disabled={isGuest}
          aria-pressed={checkedByMe}
          aria-label={checkedByMe ? "Uncheck" : "Check"}
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition ${
            checkedByMe
              ? "animate-pop border-accent bg-accent text-white"
              : "border-white/20 bg-ink-800 hover:border-white/40 disabled:cursor-not-allowed disabled:opacity-40"
          }`}
        >
          {checkedByMe ? "✓" : ""}
        </button>

        <div className="min-w-0 flex-1">
          {editing ? (
            <input
              autoFocus
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === "Enter") commitTitle();
                if (e.key === "Escape") { setDraftTitle(todo.title); setEditing(false); }
              }}
              className="w-full rounded-md bg-ink-800 px-2 py-1 text-sm outline-none"
            />
          ) : (
            <button
              type="button"
              onClick={() => isOwner && setEditing(true)}
              className={`block w-full truncate text-left text-sm ${checkedByMe ? "line-through" : ""}`}
              title={isOwner ? "Click to edit" : todo.title}
            >
              {todo.title}
            </button>
          )}

          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-white/50">
            <span className={PRIORITY_COLOR[todo.priority]}>
              {PRIORITY_LABEL[todo.priority]}
            </span>
            {todo.deadline && (
              <span className="flex items-center gap-1">
                <Clock size={11} /> {fmtDeadline(todo.deadline)}
              </span>
            )}
            <span className="text-white/30">·</span>
            <span className="truncate">{todo.owner?.display_name ?? "someone"}</span>
            {todo.checks.length > 0 && (
              <button
                onClick={() => setExpanded((v) => !v)}
                className="flex items-center gap-1 rounded-full border border-white/10 px-2 py-0.5 text-[11px] hover:border-white/20"
              >
                checked by {todo.checks.length}
                <ChevronDown size={10} className={`transition ${expanded ? "rotate-180" : ""}`} />
              </button>
            )}
          </div>

          <AnimatePresence initial={false}>
            {expanded && todo.checks.length > 0 && (
              <motion.ul
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: "auto", opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                className="mt-2 overflow-hidden text-xs text-white/60"
              >
                {todo.checks.map((c) => (
                  <li key={c.user_id} className="flex items-center justify-between border-l-2 border-white/10 pl-2 py-0.5">
                    <span>{c.profile?.display_name ?? "anon"}</span>
                    <span className="text-white/30">{new Date(c.checked_at).toLocaleString()}</span>
                  </li>
                ))}
              </motion.ul>
            )}
          </AnimatePresence>

          {isOwner && (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] text-white/50">
              <label className="flex items-center gap-1">
                <span>Deadline</span>
                <input
                  type="datetime-local"
                  value={todo.deadline ? toLocalInput(todo.deadline) : ""}
                  onChange={(e) => onUpdate({ deadline: e.target.value ? new Date(e.target.value).toISOString() : null })}
                  className="rounded-md border border-ink-700 bg-ink-800 px-2 py-1 text-[11px]"
                />
              </label>
              <select
                value={todo.priority}
                onChange={(e) => onSetPriority(todo.id, Number(e.target.value) as Priority)}
                className="rounded-md border border-ink-700 bg-ink-800 px-2 py-1 text-[11px]"
              >
                <option value={0}>No priority</option>
                <option value={1}>P1</option>
                <option value={2}>P2</option>
                <option value={3}>P3</option>
              </select>
            </div>
          )}
        </div>

        <Link
          href={`/timer/${todo.id}`}
          aria-label="Start timer"
          className="rounded-full border border-ink-700 bg-ink-800 p-2 hover:border-white/20"
        >
          <Play size={14} />
        </Link>
      </motion.div>
    </div>
  );
}

function toLocalInput(iso: string) {
  const d = new Date(iso);
  const tz = d.getTimezoneOffset() * 60000;
  return new Date(d.getTime() - tz).toISOString().slice(0, 16);
}
