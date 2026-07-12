import type { Card } from '../types'

export const MAX_BOX = 5
/** Days until next review, indexed by the box the card just moved into. */
export const INTERVAL_DAYS = [1, 1, 3, 7, 16, 35] as const
export const DAY_MS = 24 * 60 * 60 * 1000
/** Cards at or above this box count as mastered. */
export const MASTERED_BOX = 4

export type LeitnerUpdate = Pick<Card, 'box' | 'dueAt' | 'lastResult' | 'seenCount'>

/**
 * Apply one answer to a card's Leitner state.
 * Correct: box +1 (cap 5), due after the new box's interval.
 * Incorrect: box -1 (floor 0), due again immediately — a failed card goes
 * straight back into the review queue rather than being pushed out a day.
 */
export function applyAnswer(card: Card, correct: boolean, now = Date.now()): LeitnerUpdate {
  const box = correct ? Math.min(MAX_BOX, card.box + 1) : Math.max(0, card.box - 1)
  const dueAt = correct ? now + INTERVAL_DAYS[box] * DAY_MS : now
  return {
    box,
    dueAt,
    lastResult: correct ? 'correct' : 'incorrect',
    seenCount: card.seenCount + 1,
  }
}

/** Cards due for review, weakest box first (ties: earliest due first). */
export function dueCards(cards: Card[], now = Date.now()): Card[] {
  return cards
    .filter((c) => c.dueAt <= now)
    .sort((a, b) => a.box - b.box || a.dueAt - b.dueAt)
}

/** Share of cards at box >= MASTERED_BOX, as an integer percent. */
export function masteryPercent(cards: Card[]): number {
  if (cards.length === 0) return 0
  const mastered = cards.filter((c) => c.box >= MASTERED_BOX).length
  return Math.round((mastered / cards.length) * 100)
}
