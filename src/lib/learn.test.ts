import { describe, it, expect } from 'vitest'
import {
  ACTIVE_BUCKET,
  REQUIRED_CORRECT,
  applyLearnAnswer,
  initLearn,
  isDone,
  pickNext,
  questionKindFor,
  sessionProgress,
  type LearnState,
} from './learn'
import type { Card } from '../types'

function makeCards(n: number): Card[] {
  return Array.from({ length: n }, (_, i) => ({
    id: `c${i}`,
    setId: 's',
    term: `term${i}`,
    definition: `def${i}`,
    starred: false,
    box: 0,
    dueAt: 0,
    seenCount: 0,
  }))
}

describe('initLearn', () => {
  it('fills the active bucket and queues the rest', () => {
    const s = initLearn(makeCards(10))
    expect(s.active).toHaveLength(ACTIVE_BUCKET)
    expect(s.notLearned).toHaveLength(10 - ACTIVE_BUCKET)
  })
})

describe('applyLearnAnswer', () => {
  it('graduates a term after REQUIRED_CORRECT corrects and refills the bucket', () => {
    let s = initLearn(makeCards(10))
    for (let i = 0; i < REQUIRED_CORRECT; i++) s = applyLearnAnswer(s, 'c0', true)
    expect(s.learned).toEqual(['c0'])
    expect(s.active).toHaveLength(ACTIVE_BUCKET) // refilled from notLearned
    expect(s.active.some((t) => t.cardId === 'c7')).toBe(true)
    expect(s.notLearned).toHaveLength(2)
  })

  it('a wrong answer resets progress so the term must be answered correctly again', () => {
    let s = initLearn(makeCards(3))
    s = applyLearnAnswer(s, 'c0', true)
    s = applyLearnAnswer(s, 'c0', false)
    const t = s.active.find((x) => x.cardId === 'c0')!
    expect(t.progress).toBe(0)
    expect(t.wrongCount).toBe(1)
    expect(s.learned).not.toContain('c0')
  })

  it('session cannot end while any term is unanswered', () => {
    let s = initLearn(makeCards(2))
    // master c0, keep missing c1
    for (let i = 0; i < REQUIRED_CORRECT; i++) s = applyLearnAnswer(s, 'c0', true)
    for (let i = 0; i < 5; i++) s = applyLearnAnswer(s, 'c1', false)
    expect(isDone(s)).toBe(false)
    for (let i = 0; i < REQUIRED_CORRECT; i++) s = applyLearnAnswer(s, 'c1', true)
    expect(isDone(s)).toBe(true)
  })
})

describe('pickNext (weak-term prioritization)', () => {
  it('a repeatedly-missed term is asked more often than mastered-progress terms', () => {
    let s = initLearn(makeCards(5))
    // answer everything right once except c2, which is missed twice
    for (const id of ['c0', 'c1', 'c3', 'c4']) s = applyLearnAnswer(s, id, true)
    s = applyLearnAnswer(s, 'c2', false)
    s = applyLearnAnswer(s, 'c2', false)

    // simulate: count how often each term is asked over the next answers,
    // always answering c2 wrong and others right
    const askCount = new Map<string, number>()
    for (let i = 0; i < 12 && !isDone(s); i++) {
      const t = pickNext(s)!
      askCount.set(t.cardId, (askCount.get(t.cardId) ?? 0) + 1)
      s = applyLearnAnswer(s, t.cardId, t.cardId !== 'c2')
    }
    const c2Asks = askCount.get('c2') ?? 0
    for (const [id, n] of askCount) {
      if (id !== 'c2') expect(c2Asks).toBeGreaterThanOrEqual(n)
    }
    expect(c2Asks).toBeGreaterThanOrEqual(3)
  })

  it('never asks the same term twice in a row when alternatives exist', () => {
    let s = initLearn(makeCards(3))
    let prev = ''
    for (let i = 0; i < 10 && !isDone(s); i++) {
      const t = pickNext(s)!
      expect(t.cardId).not.toBe(prev)
      prev = t.cardId
      s = applyLearnAnswer(s, t.cardId, false) // always wrong: worst case for repeats
    }
  })

  it('returns the only remaining term even if just asked', () => {
    let s = initLearn(makeCards(1))
    s = applyLearnAnswer(s, 'c0', false)
    expect(pickNext(s)!.cardId).toBe('c0')
  })
})

describe('questionKindFor', () => {
  it('starts with MC/TF and escalates to written after one correct', () => {
    const fresh = { cardId: 'x', progress: 0, wrongCount: 0, lastAskedAt: -1 }
    expect(questionKindFor(fresh, () => 0.9)).toBe('mc')
    expect(questionKindFor(fresh, () => 0.1)).toBe('tf')
    expect(questionKindFor({ ...fresh, progress: 1 }, () => 0.5)).toBe('written')
  })
})

describe('sessionProgress', () => {
  it('goes 0 → 1 as terms are mastered and never reports done early', () => {
    let s: LearnState = initLearn(makeCards(2))
    expect(sessionProgress(s, 2)).toBe(0)
    s = applyLearnAnswer(s, 'c0', true)
    expect(sessionProgress(s, 2)).toBe(0.25)
    s = applyLearnAnswer(s, 'c0', true)
    s = applyLearnAnswer(s, 'c1', true)
    s = applyLearnAnswer(s, 'c1', true)
    expect(sessionProgress(s, 2)).toBe(1)
    expect(isDone(s)).toBe(true)
  })
})
