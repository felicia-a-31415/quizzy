# STATE

Build log for the offline flashcard app (see PRD). Updated after each milestone.

## Success criteria being tracked

1. Persistence: edits survive hard reload (IndexedDB).
2. Import round-trip: 30 tab-separated lines → 30 cards; JSON export → delete → import restores identically.
3. Test grades correctly and cross-session scheduling fires (`/review` shows due cards weakest-first after time advance).

## M0 — Skeleton ✅ (2026-07-12)

**Passed:**
- Converted scaffold JS → TypeScript (tsc 7.0.2, strict). `npm run build` runs `tsc --noEmit` then `vite build` — both green.
- Tailwind v4 via `@tailwindcss/vite`, Dexie schema (`sets`, `cards`, `matchScores` with `[setId+dueAt]` compound index), React Router routes `/`, `/set/:id`, `/set/:id/{learn,test,match}`, `/review` all render placeholders.
- vite-plugin-pwa wired: manifest + generateSW, 11 entries precached. PWA icons generated from favicon via `sips`.

**Failed / gotchas:**
- Lost 20 min to files landing in `public/src/pages`: a `cd public` in a previous Bash call persisted as the shell cwd, so `mkdir -p src/pages` ran from the wrong directory.

**Rules worth remembering:**
- Always use absolute paths (or re-`cd` to repo root) in shell commands — cwd persists between commands.
- Vitest config inside `vite.config.ts` needs `/// <reference types="vitest/config" />`.

## M1 — Set & card CRUD + import/export — pending
## M2 — Flashcards — pending
## M3 — Match — pending
## M4 — Test — pending
## M5 — Learn — pending
## M6 — Cross-session mastery + review — pending
## M7 — Offline hardening + PWA — pending
