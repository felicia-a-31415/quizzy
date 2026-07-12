# PRD — Offline Flashcard Study App (Quizlet clone)

**Status:** Draft v1
**Owner:** Felicia
**Last updated:** 2026-07-12

---

## 1. Context & problem

Quizlet is a flashcard study platform built around one primitive — a **study set** (a list of term/definition pairs, optionally with images/audio) — surfaced through several **study modes**. Its real value isn't any single mode; it's that the same set drives Flashcards, Learn, Test, Match, Spell, and Write without re-entering data.

The catch: the parts people actually rely on (Learn mode, Test mode, cross-session progress) increasingly sit behind a paywall and require an account and connectivity. Free Learn is now capped at ~5 rounds per set, and true cross-session scheduling is a Plus feature. Nothing about the core mechanic requires a server. Term/definition pairs are tiny; the algorithms (weak-term prioritization, Leitner-style scheduling) run fine on-device; matching and typed grading are trivial client-side.

**This app rebuilds the core Quizlet study loop as a fully offline, single-user, no-account web app.** Every feature works with the network cable unplugged after first load.

### How Quizlet actually works (research summary)

- **Data model:** A *set* = ordered list of *cards*, each with `term`, `definition`, optional `image`, optional `starred` flag. Sets group into *folders*.
- **Flashcards mode:** Flip cards; shuffle; toggle which side shows first; star cards; optional TTS.
- **Learn mode:** Adaptive. Mixes question types (multiple-choice → true/false → written) and shows harder types more as you get terms right. Internally it's a "buckets" model — a small active "Learning" bucket (~20 terms) feeds from "Not learned" and drains into "Learned"; wrong answers push a term back. Quizlet's *within-session* algorithm is ML-trained to prioritize terms you're closest to forgetting; the retired *Long-Term Learning* used a classic SM-2-style schedule (correct → interval ×~2: 1d, 3d, 7d, 16d…; wrong → reset to 1d). We replicate the **behavior**, not the ML.
- **Test mode:** Auto-generates a fixed quiz from the set — a mix of written, multiple-choice, true/false, and matching questions — then grades it in one shot.
- **Match mode:** Grid of scrambled terms and definitions; drag/click to pair them; race the clock; track best time.
- **Spell / Write:** TTS reads a term, you type it (Spell); or you're shown one side and type the other with mistake tracking (Write). Spell folds into Learn on current Quizlet.
- **Cross-session progress ("Memory Score" / Scheduled Review):** Per-card mastery state persisted over days, with review-due scheduling — the genuinely valuable paid layer.

---

## 2. Goals

1. **Create/edit/delete sets and cards** locally, with fast bulk paste import (`term<TAB>definition`, one per line — the Quizlet import format).
2. **Flashcards mode:** flip, shuffle, choose starting side, star cards, keyboard navigation.
3. **Learn mode:** adaptive question mix (MC / true-false / written) with a Learning→Learned bucket model; weak terms resurface more often; session ends at 100% mastery of the set.
4. **Test mode:** auto-generated graded quiz (written + MC + true/false + matching), configurable length and question types, single-shot scoring.
5. **Match mode:** timed drag/click pairing grid with a persisted best time per set.
6. **Cross-session mastery (the paid-tier equivalent, free here):** per-card state persisted on-device with a Leitner/SM-2 review schedule, plus a "due today" review queue and a per-set mastery meter.
7. **100% offline after first load** — installable PWA, no account, no network dependency, all data on-device.
8. **Import/export sets as JSON** so data is portable and backup-able without a server.

## 3. Non-goals (v1)

- No accounts, login, sync, or cloud storage. Single user, single device.
- No multiplayer/classroom (Quizlet Live, Blast, Categories, Study Groups).
- No AI features (Magic Notes, Q-Chat, auto-generated flashcards from notes, AI practice tests).
- No audio/TTS or image cards in v1 (TTS is a stretch goal; images are v2 — they bloat offline storage).
- No public/shared set library or search. You own only what you create/import.
- No mobile-native app (the PWA covers mobile; no App Store build).
- No server-side ML for term ordering — heuristic scheduling only.
- No rich-text/diagram cards.

## 4. Stack

Chosen for zero-backend, offline-first, and something you can ship and verify solo.

- **Framework:** React + TypeScript + Vite. (Matches your existing pomo-pink / Itineris stack — no new learning curve.)
- **Styling:** Tailwind CSS v4.
- **Local storage:** **IndexedDB** via [Dexie.js]. Not `localStorage` — you need structured queries (cards by set, cards due today) and room to grow past the ~5MB `localStorage` ceiling. Dexie gives a clean async API over IndexedDB.
- **Offline shell:** PWA via `vite-plugin-pwa` (Workbox). Service worker precaches the app shell so it loads with no network; all data already lives in IndexedDB.
- **Routing:** React Router (`/`, `/set/:id`, `/set/:id/learn`, `/set/:id/test`, `/set/:id/match`, `/review`).
- **State:** React state + a thin Dexie live-query hook (`dexie-react-hooks`). No Redux needed at this scale.
- **Testing:** Vitest for the scheduling/grading logic (the parts worth unit-testing).
- **Deploy:** Vercel static hosting (you already use it). First load online; everything after is offline.

**Deliberately excluded:** Supabase / any backend / any API. If it can't run with DevTools set to "Offline," it's out of scope for v1. (This is the one place I'd push back if you were tempted to reach for Supabase out of habit — adding it would defeat the entire premise and the primary success criterion.)

## 5. Data model

```ts
type Card = {
  id: string;
  setId: string;
  term: string;
  definition: string;
  starred: boolean;
  // cross-session mastery state:
  box: number;         // Leitner box 0..5 (0 = new/unlearned)
  dueAt: number;       // epoch ms; when this card is next due for review
  lastResult?: 'correct' | 'incorrect';
  seenCount: number;
};

type StudySet = {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
};

type MatchScore = { setId: string; bestMs: number };
```

Learn-mode session state (bucket model, weak-term prioritization) lives in memory during a session; only per-card `box`/`dueAt` persist to IndexedDB at session end.

### Scheduling logic (Leitner, replicating Quizlet's retired Long-Term Learning)

- New card: `box = 0`, due immediately.
- Correct answer: `box += 1` (cap 5); `dueAt = now + interval(box)` where intervals ≈ `[1, 1, 3, 7, 16, 35]` days.
- Incorrect answer: `box = max(0, box - 1)` (or reset to 0 — configurable); `dueAt = now + 1 day`.
- **Review queue** = all cards where `dueAt <= now`, sorted lowest box first (weakest surface first — Quizlet's "closest to forgetting" heuristic).
- **Set mastery %** = share of cards at `box >= 4`.

## 6. Milestones

Each milestone is independently shippable and independently verifiable.

**M0 — Skeleton (foundation)**
Vite + React + TS + Tailwind + Dexie scaffold. PWA plugin wired. Empty routes render. *Verify: app builds, loads, routes navigate.*

**M1 — Set & card CRUD + import/export**
Create/rename/delete sets. Add/edit/delete/star cards. Bulk paste import (`term<TAB>def`). JSON export/import. *Verify: create a 20-card set by paste, reload the page, data persists.*

**M2 — Flashcards mode**
Flip animation, shuffle, starting-side toggle, star filter, arrow-key nav. *Verify: study a set start-to-finish with keyboard only.*

**M3 — Match mode**
Scrambled grid (6–12 tiles), click-to-pair (drag optional), timer, best-time persistence. *Verify: complete a match; best time saves and beats on a faster run.*

**M4 — Test mode**
Auto-generate quiz: choose count + enabled question types (written / MC / T-F / matching). Distractors pulled from other cards in the set. Single-shot grading with a results screen showing right/wrong per question. *Verify: generate a 10-question test, submit, score matches manual count.*

**M5 — Learn mode (adaptive)**
Bucket model (active Learning bucket ~7–10 terms for small sets), question-type escalation (MC → T/F → written as a term is answered right), wrong answers requeue the term. Session runs until every term is answered correctly the required number of times. Progress bar. *Verify: deliberately miss one term repeatedly; it reappears more than mastered terms and the session won't end until it's right.*

**M6 — Cross-session mastery + Review queue**
Persist Leitner `box`/`dueAt` from Learn and Test results. `/review` shows "due today" across all sets. Per-set mastery meter on the home screen. *Verify: study today, close app, reopen tomorrow (or fast-forward the clock) — the right cards show as due, mastered ones don't.*

**M7 — Offline hardening + PWA install**
Service worker precache verified; installable; full run-through with network disabled. *Verify: DevTools → Offline, then create/study/close/reopen — everything works.*

## 7. Success criteria (self-verifiable)

You can check every one of these yourself, no external judgment needed:

1. **True offline:** In Chrome DevTools set Network to *Offline* (or airplane mode). You can create a set, study it in all four modes, close the tab, reopen, and all data and progress remain. *(This is the make-or-break criterion.)*
2. **Import round-trip:** Paste 30 lines of `term<TAB>definition` → 30 cards created correctly. Export to JSON, delete the set, re-import the JSON → identical set restored.
3. **Persistence across reload:** Any edit survives a hard refresh (data is in IndexedDB, not memory).
4. **Learn actually adapts:** A term you keep missing appears noticeably more often than terms you've mastered, and a Learn session will not report 100% until every term has been answered correctly the required number of times.
5. **Test grades correctly:** Generate a test, answer a known mix of right/wrong, and the reported score matches your hand count. Distractors are real other-card answers, never the correct one duplicated.
6. **Match works and remembers:** Complete a Match round; a faster subsequent round overwrites the best time; a slower one doesn't.
7. **Cross-session scheduling fires:** Study a set, advance the device clock (or a test hook) by 2 days, open `/review` — only cards whose `dueAt` has passed appear, weakest-box-first.
8. **Installable PWA:** The browser offers "Install app," and the installed app launches with no network.
9. **No network calls after load:** DevTools Network tab shows zero requests during a full study session after initial page load.

---

## Open questions (worth deciding before M5)

1. **Learn mastery threshold:** answer each term correctly once, or twice (Quizlet's classic "mastered = correct twice")? Twice is more faithful and more effective; costs a bit more session time. *Recommend: twice, configurable.*
2. **Wrong-answer penalty:** reset Leitner box to 0 (harsh, SM-2-style) or step down by one (gentler)? *Recommend: step down by one to avoid "ease hell"; expose as a setting.*
3. **TTS:** the Web Speech API works offline on most platforms with no bundle cost — worth folding Spell mode back in as a cheap M2.5? Low effort, decent payoff.
