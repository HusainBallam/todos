# Todos

A simple, satisfying to-do app. Next.js + Supabase.

## Features

- **Auth**: email/password (default), Google OAuth, email OTP fallback, passkey hook (when enabled on the project).
- **RLS**: anyone can browse; only owners can edit/delete their tasks.
- **Per-user checks**: a checkbox checked by you is checked only for you. Owners can expand a per-task list to see who else checked it.
- **Drag to reorder** (desktop and mobile, via a drag handle).
- **Swipe right** on your task to bump priority (P0 → P1 → P2 → P3 → reset).
- **Swipe left** on your task to delete it (with smooth exit animation).
- **Snackbar undo** for every action; **Ctrl+Z** / **Ctrl+Shift+Z** (also Ctrl+Y) for undo/redo.
- **Sort and filter** bar: priority, deadline, created, title, manual; toggle to hide checked.
- **Deadlines** per task (owner-only).
- **Completion sound** — a soft ting via Web Audio.
- **Focus timer** per task with a melting-candle animation.
- **Streaks and badges** (Spark / Blaze / Inferno).
- Responsive, mobile-friendly, dark by default.

## Quick start

```bash
# 1. install deps
npm install

# 2. start Supabase locally (Docker required)
npx supabase start

# 3. apply the migration
npx supabase db reset

# 4. set env vars (the URL + anon key are printed by `supabase start`)
cp .env.local.example .env.local
# edit .env.local with the printed values

# 5. run the app
npm run dev
```

Open http://localhost:3000.

To enable Google OAuth locally, set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in your shell, flip `enabled = true` under `[auth.external.google]` in `supabase/config.toml`, and restart `supabase`.

## Database

See [`supabase/migrations/20260507000000_init.sql`](supabase/migrations/20260507000000_init.sql) for the schema, RLS policies, the `bump_streak` RPC, and the auto-profile trigger.

## Project layout

- `src/app/` — pages (home, auth, profile, timer)
- `src/components/` — UI components
- `src/lib/supabase/` — server, browser, and middleware Supabase clients
- `src/lib/sound.ts` — Web Audio chime
- `src/lib/types.ts` — shared types
