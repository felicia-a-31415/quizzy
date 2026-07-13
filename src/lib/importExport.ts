import type { Card, StudySet } from '../types'

export type ParsedPair = { term: string; definition: string }

/**
 * Parse bulk paste: one card per line, `term<TAB>definition` or
 * `term : definition`. A tab always wins so definitions may contain colons;
 * for colon lines the first `:` splits, so terms may not contain one.
 */
export function parseBulk(text: string): ParsedPair[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .map((line) => {
      const tab = line.indexOf('\t')
      const split = tab !== -1 ? tab : line.indexOf(':')
      if (split === -1) return null
      const term = line.slice(0, split).trim()
      const definition = line.slice(split + 1).trim()
      if (!term || !definition) return null
      return { term, definition }
    })
    .filter((p): p is ParsedPair => p !== null)
}

/** @deprecated kept as an alias; use parseBulk */
export const parseTabSeparated = parseBulk

export type SetExport = {
  version: 1
  title: string
  description?: string
  cards: Array<
    Pick<Card, 'term' | 'definition' | 'starred'> &
      Partial<Pick<Card, 'image' | 'box' | 'dueAt' | 'seenCount' | 'lastResult'>>
  >
}

export function exportSet(set: StudySet, cards: Card[]): SetExport {
  return {
    version: 1,
    title: set.title,
    ...(set.description ? { description: set.description } : {}),
    cards: cards.map((c) => ({
      term: c.term,
      definition: c.definition,
      ...(c.image ? { image: c.image } : {}),
      starred: c.starred,
      box: c.box,
      dueAt: c.dueAt,
      seenCount: c.seenCount,
      ...(c.lastResult ? { lastResult: c.lastResult } : {}),
    })),
  }
}

/** Validate parsed JSON as a SetExport. Throws with a readable message on bad input. */
export function validateSetExport(data: unknown): SetExport {
  if (typeof data !== 'object' || data === null) throw new Error('Not a JSON object')
  const d = data as Record<string, unknown>
  if (d.version !== 1) throw new Error('Unsupported or missing "version" (expected 1)')
  if (typeof d.title !== 'string' || !d.title.trim()) throw new Error('Missing set "title"')
  if (!Array.isArray(d.cards)) throw new Error('Missing "cards" array')
  for (const [i, c] of d.cards.entries()) {
    if (typeof c !== 'object' || c === null) throw new Error(`Card ${i + 1} is not an object`)
    const card = c as Record<string, unknown>
    if (typeof card.term !== 'string' || typeof card.definition !== 'string') {
      throw new Error(`Card ${i + 1} is missing "term" or "definition"`)
    }
  }
  return data as SetExport
}
