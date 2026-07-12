import { describe, it, expect } from 'vitest'
import { generateTest, gradeTest, emptyAnswers, normalize, type Question } from './quiz'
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

// deterministic LCG so tests are stable
function lcg(seed = 42) {
  let s = seed
  return () => {
    s = (s * 1664525 + 1013904223) % 2 ** 32
    return s / 2 ** 32
  }
}

function pointCount(qs: Question[]): number {
  return qs.reduce((n, q) => n + (q.kind === 'matching' ? q.pairs.length : 1), 0)
}

describe('generateTest', () => {
  const cards = makeCards(12)

  it('produces the requested number of gradable points with no card repeated', () => {
    const qs = generateTest(cards, { count: 10, types: ['written', 'mc', 'tf', 'matching'] }, lcg())
    expect(pointCount(qs)).toBe(10)
    const ids = qs.flatMap((q) => (q.kind === 'matching' ? q.pairs.map((p) => p.cardId) : [q.cardId]))
    expect(new Set(ids).size).toBe(10)
  })

  it('never uses the correct definition as an MC distractor', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const qs = generateTest(cards, { count: 12, types: ['mc'] }, lcg(seed))
      for (const q of qs) {
        if (q.kind !== 'mc') continue
        expect(q.options.filter((o) => o === q.answer)).toHaveLength(1)
        expect(q.options.length).toBeGreaterThanOrEqual(2)
        expect(q.options).toContain(q.answer)
      }
    }
  })

  it('false TF questions show a real other-card definition', () => {
    const qs = generateTest(cards, { count: 12, types: ['tf'] }, lcg(7))
    const defs = new Set(cards.map((c) => c.definition))
    for (const q of qs) {
      if (q.kind !== 'tf') continue
      expect(defs.has(q.shown)).toBe(true)
      const own = cards.find((c) => c.id === q.cardId)!
      if (q.isTrue) expect(q.shown).toBe(own.definition)
      else expect(q.shown).not.toBe(own.definition)
    }
  })

  it('caps count at the set size and skips distractor types for 1-card sets', () => {
    expect(pointCount(generateTest(makeCards(3), { count: 10, types: ['written'] }, lcg()))).toBe(3)
    const one = generateTest(makeCards(1), { count: 5, types: ['mc', 'tf', 'matching', 'written'] }, lcg())
    expect(one).toHaveLength(1)
    expect(one[0].kind).toBe('written')
  })

  it('matching block has at most 4 pairs and scrambled defs are a permutation', () => {
    const qs = generateTest(cards, { count: 10, types: ['matching'] }, lcg(3))
    const m = qs.find((q) => q.kind === 'matching')!
    expect(m.pairs.length).toBeLessThanOrEqual(4)
    expect([...m.scrambledDefinitions].sort()).toEqual(m.pairs.map((p) => p.definition).sort())
  })
})

describe('gradeTest', () => {
  const cards = makeCards(8)

  it('score matches a hand count over a known right/wrong mix', () => {
    const qs = generateTest(cards, { count: 8, types: ['written', 'mc', 'tf', 'matching'] }, lcg(9))
    const answers = emptyAnswers()
    let expectedCorrect = 0
    let flip = true // answer alternate items right/wrong
    for (const q of qs) {
      if (q.kind === 'matching') {
        for (const p of q.pairs) {
          answers.matching[p.cardId] = flip ? p.definition : 'wrong def'
          if (flip) expectedCorrect++
          flip = !flip
        }
      } else if (q.kind === 'written') {
        answers.written[q.cardId] = flip ? q.answer.toUpperCase() : 'nope'
        if (flip) expectedCorrect++ // case-insensitive grading
        flip = !flip
      } else if (q.kind === 'mc') {
        answers.mc[q.cardId] = flip ? q.answer : q.options.find((o) => o !== q.answer)!
        if (flip) expectedCorrect++
        flip = !flip
      } else {
        answers.tf[q.cardId] = flip ? q.isTrue : !q.isTrue
        if (flip) expectedCorrect++
        flip = !flip
      }
    }
    const graded = gradeTest(qs, answers)
    expect(graded).toHaveLength(8)
    expect(graded.filter((g) => g.correct)).toHaveLength(expectedCorrect)
  })

  it('unanswered questions grade as incorrect', () => {
    const qs = generateTest(cards, { count: 4, types: ['written', 'mc', 'tf'] }, lcg(5))
    const graded = gradeTest(qs, emptyAnswers())
    expect(graded.every((g) => !g.correct)).toBe(true)
  })

  it('written grading is whitespace- and case-insensitive', () => {
    expect(normalize('  Hello   World ')).toBe(normalize('hello world'))
  })
})
