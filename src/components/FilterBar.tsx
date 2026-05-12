"use client";

import { ArrowDownUp, EyeOff, Eye } from "lucide-react";

export type SortKey = "priority" | "deadline" | "created" | "title" | "position";
export type SortDir = "asc" | "desc";

const KEYS: { value: SortKey; label: string }[] = [
  { value: "priority", label: "Priority" },
  { value: "deadline", label: "Deadline" },
  { value: "created", label: "Created" },
  { value: "title", label: "Title" },
  { value: "position", label: "Manual" },
];

type Props = {
  sortKey: SortKey;
  sortDir: SortDir;
  hideChecked: boolean;
  onSortKey: (k: SortKey) => void;
  onSortDir: (d: SortDir) => void;
  onToggleHide: () => void;
};

export default function FilterBar({ sortKey, sortDir, hideChecked, onSortKey, onSortDir, onToggleHide }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-ink-700 bg-ink-900/60 p-2">
      <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
        {KEYS.map((k) => (
          <button
            key={k.value}
            onClick={() => onSortKey(k.value)}
            className={`whitespace-nowrap rounded-full px-3 py-1.5 text-xs transition ${
              sortKey === k.value ? "bg-accent text-white" : "text-white/70 hover:bg-ink-800"
            }`}
          >
            {k.label}
          </button>
        ))}
      </div>
      <div className="ml-auto flex items-center gap-1.5">
        <button
          onClick={() => onSortDir(sortDir === "asc" ? "desc" : "asc")}
          aria-label="Toggle sort direction"
          className="flex items-center gap-1 rounded-full border border-ink-700 bg-ink-800 px-2.5 py-1.5 text-xs hover:border-white/20"
        >
          <ArrowDownUp size={12} />
          {sortDir.toUpperCase()}
        </button>
        <button
          onClick={onToggleHide}
          className={`flex items-center gap-1 rounded-full px-2.5 py-1.5 text-xs transition ${
            hideChecked ? "bg-accent text-white" : "border border-ink-700 bg-ink-800 hover:border-white/20"
          }`}
        >
          {hideChecked ? <EyeOff size={12} /> : <Eye size={12} />}
          {hideChecked ? "Hide checked" : "Show all"}
        </button>
      </div>
    </div>
  );
}
