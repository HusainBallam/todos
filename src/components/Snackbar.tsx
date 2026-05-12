"use client";

import { AnimatePresence, motion } from "framer-motion";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Undo2 } from "lucide-react";

type UndoEntry = {
  id: number;
  message: string;
  undo: () => Promise<void> | void;
  redo?: () => Promise<void> | void;
};

type SnackbarCtx = {
  push: (entry: Omit<UndoEntry, "id">) => void;
  undoLast: () => void;
  redoLast: () => void;
};

const Ctx = createContext<SnackbarCtx | null>(null);

export function useSnackbar() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useSnackbar outside provider");
  return ctx;
}

export function SnackbarProvider({ children }: { children: React.ReactNode }) {
  const [current, setCurrent] = useState<UndoEntry | null>(null);
  const undoStack = useRef<UndoEntry[]>([]);
  const redoStack = useRef<UndoEntry[]>([]);
  const idRef = useRef(1);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const dismiss = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    setCurrent(null);
  }, []);

  const push = useCallback<SnackbarCtx["push"]>((entry) => {
    const e: UndoEntry = { id: idRef.current++, ...entry };
    undoStack.current.push(e);
    redoStack.current = [];
    setCurrent(e);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCurrent(null), 5000);
  }, []);

  const undoLast = useCallback(async () => {
    const e = undoStack.current.pop();
    if (!e) return;
    await e.undo();
    redoStack.current.push(e);
    dismiss();
  }, [dismiss]);

  const redoLast = useCallback(async () => {
    const e = redoStack.current.pop();
    if (!e || !e.redo) return;
    await e.redo();
    undoStack.current.push(e);
  }, []);

  // Ctrl+Z / Ctrl+Shift+Z keyboard shortcuts
  useEffect(() => {
    const onKey = (ev: KeyboardEvent) => {
      const target = ev.target as HTMLElement | null;
      const isInput = target && /input|textarea/i.test(target.tagName);
      if (isInput && (target as HTMLInputElement).type !== "checkbox") return;
      if (!(ev.ctrlKey || ev.metaKey)) return;
      const k = ev.key.toLowerCase();
      if (k === "z" && !ev.shiftKey) {
        ev.preventDefault();
        undoLast();
      } else if ((k === "z" && ev.shiftKey) || k === "y") {
        ev.preventDefault();
        redoLast();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [undoLast, redoLast]);

  const value = useMemo(() => ({ push, undoLast, redoLast }), [push, undoLast, redoLast]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <AnimatePresence>
        {current && (
          <motion.div
            key={current.id}
            initial={{ y: 80, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 80, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2"
          >
            <div className="flex items-center gap-3 rounded-full border border-ink-700 bg-ink-800/95 px-4 py-2 shadow-2xl backdrop-blur">
              <span className="text-sm">{current.message}</span>
              <button
                onClick={undoLast}
                className="flex items-center gap-1 rounded-full bg-accent px-3 py-1 text-xs font-medium text-white hover:bg-accent-soft"
              >
                <Undo2 size={14} /> Undo
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Ctx.Provider>
  );
}
