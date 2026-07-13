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
## M3 — Match ✅ (2026-07-12)

**Passed:**
- 6-pair (12-tile) scrambled grid, click-to-pair, 100ms timer, wrong-pair flash, best time persisted in `matchScores` (only overwritten when faster). Verified end-to-end via Playwright: first run records best, deliberately slower second run does not overwrite it.

**Failed / gotchas:**
- E2E first showed "New best" badge missing — turned out to be a script race (badge renders after an async IndexedDB write), not an app bug. Rule: **after any click that triggers a Dexie write, `waitForSelector` on the expected text before asserting.**

## M4 — Test ✅ (2026-07-12)

**Passed:**
- Quiz generator: configurable count + types (written/MC/TF/matching), cards drawn without repeats, MC distractors are real other-card definitions and never duplicate the correct answer (property-tested over 20 seeds), false TF statements use real other-card definitions, 1-card sets fall back to written-only. Grading is case/whitespace-insensitive for written; unanswered = incorrect. 8 Vitest tests green with a seeded LCG for determinism.
- E2E: generated a 10-question all-written test, answered a known 7-right/3-wrong mix → UI reported exactly `Score: 7 / 10 (70%)`.
- Test results persist Leitner state (correct → box+1, wrong → box−1 floor 0, both reschedule `dueAt`).

**Failed:** nothing in-app.

**Rules worth remembering:**
- Inject `rand` into generation logic — property tests over many seeds caught nothing this time but make the distractor guarantees actually testable.

## M5 — Learn ✅ (2026-07-12)

**Passed:**
- Session engine (`src/lib/learn.ts`, pure reducer, 9 tests): active bucket of 7 feeding from not-learned; mastered = 2 corrects (Quizlet classic); wrong resets in-session progress; question kind escalates MC/TF → written; weakest-first pick that never repeats the same term twice in a row when alternatives exist; progress bar = corrects achieved / required; `isDone` only when every term mastered.
- E2E through the real UI: sabotaged "charlie" 3 times — it was asked 5×, every other term 2×, and the session refused to end until charlie was answered correctly twice (PRD criterion 4 verified at the surface).
- Leitner persistence at session end: a card mastered with zero wrongs counts correct for the day, otherwise incorrect.

**Failed:** nothing.

## M6 — Cross-session mastery + review ✅ (2026-07-12)

**Passed:**
- `/review`: due queue across all sets (`dueAt <= now`), sorted weakest-box-first then earliest-due; reveal + self-grade flow persists via the same `applyAnswer`; home shows per-set mastery meter (box ≥ 4) and a due-count banner.
- E2E: after the 10-card test, exactly 20 of 30 cards remained due (all touched cards scheduled ≥ +1 day); with `Date.now()` shifted +2 days in a fresh page, all 30 due, first row `box 0` (weakest first); grading advanced the queue.

**Failed / gotchas:**
- My E2E expectation of "23 due" was wrong — **wrong answers also schedule `dueAt = now + 1 day`** (per PRD), so all 10 tested cards left the queue. The app was right; the assertion was fixed.

## M7 — Offline hardening + PWA ✅ (2026-07-12)

**Passed (all via Playwright against the production `vite preview` build):**
- Service worker active; manifest present (name, 3 icons incl. maskable, standalone).
- With `context.setOffline(true)`: hard reload serves app + data, creating a card works offline and survives another offline reload, zero non-local network requests during the whole offline session.
- Export/import round-trip: exported JSON (31 cards incl. `box`/`dueAt`), deleted the set, re-imported the file → identical set restored.
- **22/22 end-to-end checks green** (17 core + 5 Learn/Match), on top of 31 Vitest unit tests.

**Rules worth remembering:**
- The SW only exists in the production build — verify offline behavior against `vite preview`, never `vite dev`.
- `sips -s format png icon.svg --out x.png -z N N` is a zero-dependency way to make PWA PNG icons on macOS.

## R1 — Architecture/UI/feature refresh ✅ (2026-07-12)

**Passed (17/17 Playwright checks + 33 unit tests):**
- **Leitner fix:** a failed card is now due immediately (`dueAt = now`), not pushed out a day. Verified at the surface: after a 7-right/3-wrong test, 24 cards due (3 failed back in the queue instantly). Note: this deliberately diverges from the original PRD §5, which specified `wrong → +1 day`.
- **Write-then-render:** Match and Learn now resolve their IndexedDB writes *before* switching to the done screen, eliminating the badge/state frame-lag the Playwright run exposed.
- **`/create` route:** all creation inputs (title, single add, plain-text bulk area, JSON import) moved off Home into a dedicated view reached by the `+` button in the header's top-right. Cards accumulate in a client-side pending list before one-shot set creation.
- **Bulk parser:** now accepts `Term : Definition` and `Term<TAB>Definition` per line; tab beats colon so definitions may contain colons; first colon splits otherwise.
- **Serif typography:** ~~`--font-sans` overridden with an Iowan Old Style/Palatino/Charter/Georgia stack~~ — reverted to a system sans-serif stack alongside the Quizlet-style `/create` redesign (rich-text card editor: bold/italic/strike/highlight stored as whitelisted inline HTML, see `src/lib/richtext.ts`).
- **Dark mode:** class-based (`@custom-variant dark`), **default on first load** (overrides system preference), toggle in header persisted to localStorage, applied before first paint (no flash). Full `dark:` variant pass across every page.
- **Google auth:** GIS One Tap layer (`src/lib/auth.ts`), profile persisted in IndexedDB (`profile` table, Dexie v2) so sign-in survives offline restarts. Script loads lazily only on user action; every failure path (offline, blocked, unconfigured) resolves to a readable message. Sign-in button hidden entirely when `VITE_GOOGLE_CLIENT_ID` is unset. Verified offline: zero uncaught errors, full CRUD, no dead auth UI.

**Not verified:** the actual Google OAuth handshake — requires a real `VITE_GOOGLE_CLIENT_ID` (see `.env.example`) and an authorized origin; everything around it (persistence, offline behavior, error paths) is covered.

**Rules worth remembering:**
- Tailwind v4 class-based dark mode needs `@custom-variant dark (&:where(.dark, .dark *));` — the v3 `darkMode: 'class'` config doesn't exist.
- Apply the theme class in `main.tsx` before `createRoot` to avoid a light-mode flash.
- A mechanical perl pass appending `dark:` variants (with `(?<!:)` lookbehind to skip prefixed utilities) beats hand-editing seven files.

## Final status vs success criteria

1. **Persistence across reload** ✅ (edits + offline-created cards survive hard reloads)
2. **Import round-trip** ✅ (30 tab lines → 30 cards; JSON export → delete → import restores)
3. **Test grades correctly + scheduling fires** ✅ (7/10 hand-count match; +2 days → correct due set, weakest-first)

Also verified from the PRD's wider list: true offline (1), Learn adapts (4), Match best time (6), installable-shape PWA (8), zero network calls (9).
