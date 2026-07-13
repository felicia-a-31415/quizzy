import { sample, shuffle } from './shuffle'
import { stripRich } from './richtext'
import type { Card } from '../types'

export type WrittenQuestion = {
  kind: 'written'
  cardId: string
  prompt: string // term
  answer: string // definition
}

export type MCQuestion = {
  kind: 'mc'
  cardId: string
  prompt: string
  options: string[] // includes the answer, shuffled
  answer: string
}

export type TFQuestion = {
  kind: 'tf'
  cardId: string
  prompt: string // term
  shown: string // definition shown (true or a distractor)
  isTrue: boolean
}

export type MatchingQuestion = {
  kind: 'matching'
  pairs: Array<{ cardId: string; term: string; definition: string }>
  scrambledDefinitions: string[]
}

export type Question = WrittenQuestion | MCQuestion | TFQuestion | MatchingQuestion

export type QuestionType = 'written' | 'mc' | 'tf' | 'matching'

export type TestConfig = {
  count: number
  types: QuestionType[]
}

const MATCHING_PAIRS = 4

/**
 * Build a test: `count` cards are drawn without repeats and spread across the
 * enabled types. Matching consumes up to MATCHING_PAIRS cards as one question.
 * MC and TF need at least one other card in the set for distractors, so with a
 * 1-card set those types are skipped.
 */
export function generateTest(cards: Card[], config: TestConfig, rand: () => number = Math.random): Question[] {
  const enabled = config.types.filter((t) => {
    if ((t === 'mc' || t === 'tf' || t === 'matching') && cards.length < 2) return false
    return true
  })
  if (enabled.length === 0 || cards.length === 0) return []

  const count = Math.min(config.count, cards.length)
  const chosen = sample(cards, count, rand)
  const questions: Question[] = []
  let i = 0

  // one matching block first, if enabled and enough cards remain
  if (enabled.includes('matching') && count - i >= 2) {
    const take = Math.min(MATCHING_PAIRS, count - i)
    const pairs = chosen.slice(i, i + take).map((c) => ({ cardId: c.id, term: c.term, definition: c.definition }))
    questions.push({
      kind: 'matching',
      pairs,
      scrambledDefinitions: shuffle(pairs.map((p) => p.definition), rand),
    })
    i += take
  }

  const cycle = enabled.filter((t) => t !== 'matching')
  let ci = 0
  for (; i < count; i++) {
    const card = chosen[i]
    const type = cycle.length > 0 ? cycle[ci++ % cycle.length] : null
    if (type === 'written' || type === null) {
      questions.push({ kind: 'written', cardId: card.id, prompt: card.term, answer: card.definition })
    } else if (type === 'mc') {
      const distractors = sample(
        cards.filter((c) => c.id !== card.id && c.definition !== card.definition),
        3,
        rand,
      ).map((c) => c.definition)
      questions.push({
        kind: 'mc',
        cardId: card.id,
        prompt: card.term,
        options: shuffle([card.definition, ...distractors], rand),
        answer: card.definition,
      })
    } else {
      const isTrue = rand() < 0.5
      let shown = card.definition
      if (!isTrue) {
        const others = cards.filter((c) => c.id !== card.id && c.definition !== card.definition)
        if (others.length === 0) {
          questions.push({ kind: 'written', cardId: card.id, prompt: card.term, answer: card.definition })
          continue
        }
        shown = sample(others, 1, rand)[0].definition
      }
      questions.push({ kind: 'tf', cardId: card.id, prompt: card.term, shown, isTrue })
    }
  }
  return questions
}

export type Answers = {
  written: Record<string, string> // cardId -> typed answer
  mc: Record<string, string> // cardId -> chosen option
  tf: Record<string, boolean> // cardId -> user's true/false
  matching: Record<string, string> // cardId -> chosen definition
}

export const emptyAnswers = (): Answers => ({ written: {}, mc: {}, tf: {}, matching: {} })

export function normalize(s: string): string {
  // strip stored rich-text tags so typed answers grade against plain text
  return stripRich(s).trim().toLowerCase().replace(/\s+/g, ' ')
}

export type GradedItem = {
  cardId: string
  correct: boolean
  expected: string
  given: string
  label: string // what was asked, for the results screen
}

/** Grade one point per card; a matching block yields one item per pair. */
export function gradeTest(questions: Question[], answers: Answers): GradedItem[] {
  const items: GradedItem[] = []
  for (const q of questions) {
    if (q.kind === 'written') {
      const given = answers.written[q.cardId] ?? ''
      items.push({
        cardId: q.cardId,
        correct: normalize(given) === normalize(q.answer),
        expected: q.answer,
        given,
        label: q.prompt,
      })
    } else if (q.kind === 'mc') {
      const given = answers.mc[q.cardId] ?? ''
      items.push({ cardId: q.cardId, correct: given === q.answer, expected: q.answer, given, label: q.prompt })
    } else if (q.kind === 'tf') {
      const given = answers.tf[q.cardId]
      items.push({
        cardId: q.cardId,
        correct: given !== undefined && given === q.isTrue,
        expected: q.isTrue ? 'True' : 'False',
        given: given === undefined ? '' : given ? 'True' : 'False',
        label: `${q.prompt} = ${q.shown}`,
      })
    } else {
      for (const pair of q.pairs) {
        const given = answers.matching[pair.cardId] ?? ''
        items.push({
          cardId: pair.cardId,
          correct: given === pair.definition,
          expected: pair.definition,
          given,
          label: pair.term,
        })
      }
    }
  }
  return items
}
