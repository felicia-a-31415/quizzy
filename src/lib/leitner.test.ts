import { describe, it, expect } from 'vitest'
import { applyAnswer, dueCards, masteryPercent, DAY_MS, INTERVAL_DAYS } from './leitner'
import type { Card } from '../types'

const NOW = 1_750_000_000_000

function card(over: Partial<Card> = {}): Card {
  return {
    id: 'c',
    setId: 's',
    term: 't',
    definition: 'd',
    starred: false,
    box: 0,
    dueAt: 0,
    seenCount: 0,
    ...over,
  }
}

describe('applyAnswer', () => {
  it('correct moves box up and schedules by the new box interval', () => {
    const u = applyAnswer(card({ box: 1, seenCount: 4 }), true, NOW)
    expect(u.box).toBe(2)
    expect(u.dueAt).toBe(NOW + INTERVAL_DAYS[2] * DAY_MS) // 3 days
    expect(u.lastResult).toBe('correct')
    expect(u.seenCount).toBe(5)
  })

  it('caps the box at 5', () => {
    expect(applyAnswer(card({ box: 5 }), true, NOW).box).toBe(5)
  })

  it('incorrect steps the box down one and comes due in 1 day', () => {
    const u = applyAnswer(card({ box: 3 }), false, NOW)
    expect(u.box).toBe(2)
    expect(u.dueAt).toBe(NOW + DAY_MS)
    expect(u.lastResult).toBe('incorrect')
  })

  it('incorrect on a new card stays at box 0', () => {
    expect(applyAnswer(card({ box: 0 }), false, NOW).box).toBe(0)
  })
})

describe('dueCards', () => {
  it('returns only cards with dueAt <= now, weakest box first', () => {
    const a = card({ id: 'a', box: 3, dueAt: NOW - 1 })
    const b = card({ id: 'b', box: 0, dueAt: NOW })
    const c = card({ id: 'c', box: 1, dueAt: NOW + 1 }) // not due
    const d = card({ id: 'd', box: 1, dueAt: NOW - 5 })
    expect(dueCards([a, b, c, d], NOW).map((x) => x.id)).toEqual(['b', 'd', 'a'])
  })

  it('breaks box ties by earliest due', () => {
    const a = card({ id: 'a', box: 1, dueAt: NOW - 1 })
    const b = card({ id: 'b', box: 1, dueAt: NOW - 10 })
    expect(dueCards([a, b], NOW).map((x) => x.id)).toEqual(['b', 'a'])
  })
})

describe('masteryPercent', () => {
  it('is the share of cards at box >= 4', () => {
    const cards = [card({ box: 4 }), card({ box: 5 }), card({ box: 3 }), card({ box: 0 })]
    expect(masteryPercent(cards)).toBe(50)
  })

  it('is 0 for an empty set', () => {
    expect(masteryPercent([])).toBe(0)
  })
})
