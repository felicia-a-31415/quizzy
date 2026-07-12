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

## M1 — Set & card CRUD + import/export ✅ (2026-07-12)

**Passed:**
- Home: create/import sets, live set list ordered by `updatedAt`, mastery meter, due-count banner. SetDetail: add/edit/delete/star cards, rename/delete set (cascade delete of cards + match scores in one Dexie transaction), bulk tab-paste import with live count preview, JSON export (Blob download) / import with validation.
- Pure logic split into `src/lib` (`importExport.ts`, `repo.ts`, `leitner.ts`, `shuffle.ts`) so it's unit-testable without a DOM/IndexedDB: 14 Vitest tests green (parser edge cases: blank lines, tab-less lines, extra tabs kept in definition, 30-line paste → 30 pairs; JSON round-trip preserves mastery state; validation rejects malformed payloads with readable errors).
- Leitner core (`applyAnswer`, `dueCards`, `masteryPercent`) written and tested early since Home's mastery meter needs it — M6 will only need persistence wiring.

**Failed:** nothing.

**Rules worth remembering:**
- Export includes `box`/`dueAt`/`seenCount` so a JSON backup round-trip preserves study progress, not just content (PRD criterion 2 says "identical set restored").
- `useLiveQuery` returns `undefined` while loading — distinguish `undefined` (loading) from `null`/missing (not found) before rendering "not found".

## M2 — Flashcards ✅ (2026-07-12)

**Passed:**
- 3D flip animation (CSS `preserve-3d`), click or space/↑/↓ to flip, ←/→ navigate, S toggles star, shuffle (Fisher–Yates) with "original order" restore, front-side toggle (term/definition), starred-only filter.
- Keyboard handler ignores events originating in inputs/textareas so typing in card-edit forms doesn't flip the deck.

**Failed:** nothing.
## M3 — Match — pending
## M4 — Test — pending
## M5 — Learn — pending
## M6 — Cross-session mastery + review — pending
## M7 — Offline hardening + PWA — pending
