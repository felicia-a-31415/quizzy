# Quizzy

An offline-first flashcard study app — the core Quizlet loop (Flashcards, Learn, Test,
Match, spaced review) rebuilt as a single-user, no-account PWA. Everything works with
the network unplugged after first load; all data lives on-device in IndexedDB.

## Features

- **Sets & cards** — dedicated `/create` view (the `+` button, top right): title, one-at-a-time
  adds, and a plain-text bulk area accepting `term : definition` or `term<TAB>definition` per
  line; rename/delete sets; edit/delete/star cards; JSON export/import that preserves study
  progress.
- **Flashcards** — flip animation, shuffle, front-side toggle, starred-only filter, full
  keyboard nav (←/→ navigate, space flips, S stars).
- **Learn** — adaptive session: multiple choice / true-false first, escalating to written;
  each term must be answered correctly twice; misses reset it and resurface it more often.
- **Test** — auto-generated graded quiz (written, multiple choice, true/false, matching)
  with configurable length and types; distractors are real other-card answers.
- **Match** — timed pairing grid with a persisted best time per set.
- **Cross-session mastery** — Leitner scheduling (correct → box up, intervals 1/1/3/7/16/35
  days; wrong → box down and due again immediately). `/review` shows everything due, weakest
  first; each set shows a mastery meter.
- **PWA** — installable, service-worker precached, zero network dependency after load.
- **Dark mode by default** — high-contrast inverted palette, clean sans-serif typography, and a
  header toggle persisted locally (overrides system preference).
- **Optional Google sign-in** — set `VITE_GOOGLE_CLIENT_ID` (see `.env.example`) to show a
  sign-in button; the profile is stored in IndexedDB so it survives offline restarts, and the
  app is fully functional signed-out or offline.

## Getting started

```bash
npm install
npm run dev        # dev server (no service worker)
npm run build      # typecheck + production build
npm run preview    # serve the build — use this to exercise offline/PWA behavior
npm test           # Vitest unit tests for scheduling/grading/session logic
```

## Tech stack

- React 19 + TypeScript + Vite
- Tailwind CSS v4
- Dexie.js over IndexedDB (`dexie-react-hooks` for live queries)
- React Router · vite-plugin-pwa (Workbox) · Vitest

## Project structure

```
src/
├── db.ts               # Dexie schema (sets, cards, matchScores)
├── types.ts            # Card / StudySet / MatchScore
├── lib/                # pure, unit-tested logic
│   ├── leitner.ts      #   spaced-repetition scheduling + due queue + mastery
│   ├── learn.ts        #   adaptive Learn session engine (bucket model)
│   ├── quiz.ts         #   test generation + grading
│   ├── importExport.ts #   tab-paste parser, JSON export/validate
│   ├── repo.ts         #   Dexie write operations
│   └── shuffle.ts      #   Fisher–Yates + sample
├── pages/              # Home, SetDetail, Learn, TestMode, Match, Review
└── components/         # Flashcards
```

See `PRD.md`-driven build log in [STATE.md](STATE.md).
