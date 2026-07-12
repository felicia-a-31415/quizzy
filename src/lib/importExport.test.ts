import { describe, it, expect } from 'vitest'
import { parseBulk as parseTabSeparated, exportSet, validateSetExport } from './importExport'
import type { Card, StudySet } from '../types'

describe('parseTabSeparated', () => {
  it('parses term<TAB>definition lines', () => {
    const out = parseTabSeparated('hola\thello\nadiós\tgoodbye')
    expect(out).toEqual([
      { term: 'hola', definition: 'hello' },
      { term: 'adiós', definition: 'goodbye' },
    ])
  })

  it('skips blank lines, tab-less lines, and empty sides', () => {
    const out = parseTabSeparated('a\t1\n\nno-tab-line\n\t2\nb\t\nc\t3\n')
    expect(out).toEqual([
      { term: 'a', definition: '1' },
      { term: 'c', definition: '3' },
    ])
  })

  it('keeps extra tabs inside the definition', () => {
    expect(parseTabSeparated('a\tx\ty')).toEqual([{ term: 'a', definition: 'x\ty' }])
  })

  it('parses colon-delimited lines', () => {
    expect(parseTabSeparated('hola : hello\nadiós: goodbye')).toEqual([
      { term: 'hola', definition: 'hello' },
      { term: 'adiós', definition: 'goodbye' },
    ])
  })

  it('tab beats colon, and only the first colon splits', () => {
    expect(parseTabSeparated('time\t12:30')).toEqual([{ term: 'time', definition: '12:30' }])
    expect(parseTabSeparated('ratio : 1:2')).toEqual([{ term: 'ratio', definition: '1:2' }])
  })

  it('parses 30 lines into 30 pairs', () => {
    const text = Array.from({ length: 30 }, (_, i) => `term${i}\tdef${i}`).join('\n')
    expect(parseTabSeparated(text)).toHaveLength(30)
  })
})

describe('export/validate round-trip', () => {
  const set: StudySet = { id: 's1', title: 'Spanish', createdAt: 1, updatedAt: 2 }
  const cards: Card[] = [
    { id: 'c1', setId: 's1', term: 'hola', definition: 'hello', starred: true, box: 2, dueAt: 99, seenCount: 3, lastResult: 'correct' },
    { id: 'c2', setId: 's1', term: 'adiós', definition: 'goodbye', starred: false, box: 0, dueAt: 0, seenCount: 0 },
  ]

  it('round-trips through JSON preserving content and mastery state', () => {
    const json = JSON.stringify(exportSet(set, cards))
    const restored = validateSetExport(JSON.parse(json))
    expect(restored.title).toBe('Spanish')
    expect(restored.cards).toHaveLength(2)
    expect(restored.cards[0]).toMatchObject({ term: 'hola', definition: 'hello', starred: true, box: 2, dueAt: 99, seenCount: 3, lastResult: 'correct' })
  })

  it('rejects malformed payloads with readable errors', () => {
    expect(() => validateSetExport(null)).toThrow('Not a JSON object')
    expect(() => validateSetExport({ version: 2, title: 'x', cards: [] })).toThrow('version')
    expect(() => validateSetExport({ version: 1, cards: [] })).toThrow('title')
    expect(() => validateSetExport({ version: 1, title: 'x' })).toThrow('cards')
    expect(() => validateSetExport({ version: 1, title: 'x', cards: [{ term: 'a' }] })).toThrow('Card 1')
  })
})
