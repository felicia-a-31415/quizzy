import { db, newId } from '../db'
import type { Card, StudySet } from '../types'
import type { ParsedPair, SetExport } from './importExport'

export function makeCard(setId: string, term: string, definition: string, image?: string): Card {
  return {
    id: newId(),
    setId,
    term,
    definition,
    ...(image ? { image } : {}),
    starred: false,
    box: 0,
    dueAt: Date.now(),
    seenCount: 0,
  }
}

export async function createSet(title: string, description?: string): Promise<StudySet> {
  const now = Date.now()
  const set: StudySet = {
    id: newId(),
    title,
    ...(description ? { description } : {}),
    createdAt: now,
    updatedAt: now,
  }
  await db.sets.add(set)
  return set
}

export async function renameSet(id: string, title: string): Promise<void> {
  await db.sets.update(id, { title, updatedAt: Date.now() })
}

export async function touchSet(id: string): Promise<void> {
  await db.sets.update(id, { updatedAt: Date.now() })
}

export async function deleteSet(id: string): Promise<void> {
  await db.transaction('rw', db.sets, db.cards, db.matchScores, async () => {
    await db.cards.where('setId').equals(id).delete()
    await db.matchScores.delete(id)
    await db.sets.delete(id)
  })
}

export async function addCards(
  setId: string,
  pairs: Array<ParsedPair & { image?: string }>,
): Promise<number> {
  const cards = pairs.map((p) => makeCard(setId, p.term, p.definition, p.image))
  await db.transaction('rw', db.cards, db.sets, async () => {
    await db.cards.bulkAdd(cards)
    await touchSet(setId)
  })
  return cards.length
}

export async function importSet(data: SetExport): Promise<StudySet> {
  const set = await createSet(data.title, data.description)
  const now = Date.now()
  const cards: Card[] = data.cards.map((c) => ({
    ...makeCard(set.id, c.term, c.definition, c.image),
    starred: c.starred ?? false,
    box: c.box ?? 0,
    dueAt: c.dueAt ?? now,
    seenCount: c.seenCount ?? 0,
    ...(c.lastResult ? { lastResult: c.lastResult } : {}),
  }))
  await db.cards.bulkAdd(cards)
  return set
}
