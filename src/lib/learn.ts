import type { Card } from '../types'

/** Corrects needed to master a term within a session (Quizlet classic = 2). */
export const REQUIRED_CORRECT = 2
/** Size of the active "Learning" bucket. */
export const ACTIVE_BUCKET = 7

export type LearnTermState = {
  cardId: string
  progress: number // corrects so far, 0..REQUIRED_CORRECT
  wrongCount: number // total wrong answers this session
  lastAskedAt: number // sequence number of the last time it was asked
}

export type LearnState = {
  notLearned: string[] // cardIds waiting to enter the active bucket
  active: LearnTermState[]
  learned: string[] // cardIds mastered this session
  seq: number // monotonically increasing question counter
}

export type LearnQuestionKind = 'mc' | 'tf' | 'written'

export function initLearn(cards: Card[]): LearnState {
  const ids = cards.map((c) => c.id)
  const active = ids.slice(0, ACTIVE_BUCKET).map((cardId) => ({
    cardId,
    progress: 0,
    wrongCount: 0,
    lastAskedAt: -1,
  }))
  return { notLearned: ids.slice(ACTIVE_BUCKET), active, learned: [], seq: 0 }
}

export function isDone(state: LearnState): boolean {
  return state.active.length === 0 && state.notLearned.length === 0
}

/** 0..1 share of total required corrects achieved. */
export function sessionProgress(state: LearnState, totalCards: number): number {
  if (totalCards === 0) return 1
  const activePts = state.active.reduce((n, t) => n + t.progress, 0)
  return (state.learned.length * REQUIRED_CORRECT + activePts) / (totalCards * REQUIRED_CORRECT)
}

/**
 * Pick the next term to ask: weakest first (lowest progress, then most wrongs),
 * but never the same term twice in a row when an alternative exists.
 */
export function pickNext(state: LearnState): LearnTermState | null {
  if (state.active.length === 0) return null
  const sorted = [...state.active].sort(
    (a, b) => a.progress - b.progress || b.wrongCount - a.wrongCount || a.lastAskedAt - b.lastAskedAt,
  )
  const justAsked = sorted.length > 1 ? state.seq - 1 : -2
  return sorted.find((t) => t.lastAskedAt !== justAsked) ?? sorted[0]
}

/** Question type escalates with progress: MC first, then written. TF mixed into the first stage. */
export function questionKindFor(term: LearnTermState, rand: () => number = Math.random): LearnQuestionKind {
  if (term.progress === 0) return rand() < 0.3 ? 'tf' : 'mc'
  return 'written'
}

/**
 * Apply an answer. Correct: +1 progress; at REQUIRED_CORRECT the term graduates
 * to `learned` and the bucket refills from `notLearned`. Wrong: progress resets
 * to 0 and the term stays in the bucket.
 */
export function applyLearnAnswer(state: LearnState, cardId: string, correct: boolean): LearnState {
  const seq = state.seq + 1
  const term = state.active.find((t) => t.cardId === cardId)
  if (!term) return { ...state, seq }

  if (correct && term.progress + 1 >= REQUIRED_CORRECT) {
    const notLearned = [...state.notLearned]
    const active = state.active.filter((t) => t.cardId !== cardId)
    const refill = notLearned.shift()
    if (refill) active.push({ cardId: refill, progress: 0, wrongCount: 0, lastAskedAt: -1 })
    return { notLearned, active, learned: [...state.learned, cardId], seq }
  }

  const active = state.active.map((t) =>
    t.cardId === cardId
      ? {
          ...t,
          progress: correct ? t.progress + 1 : 0,
          wrongCount: t.wrongCount + (correct ? 0 : 1),
          lastAskedAt: state.seq,
        }
      : t,
  )
  return { ...state, active, seq }
}

