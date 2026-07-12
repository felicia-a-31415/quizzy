import Dexie, { type EntityTable } from 'dexie'
import type { Card, StudySet, MatchScore, UserProfile } from './types'

export const db = new Dexie('quizzy') as Dexie & {
  sets: EntityTable<StudySet, 'id'>
  cards: EntityTable<Card, 'id'>
  matchScores: EntityTable<MatchScore, 'setId'>
  profile: EntityTable<UserProfile, 'id'>
}

db.version(1).stores({
  sets: 'id, title, updatedAt',
  cards: 'id, setId, dueAt, [setId+dueAt]',
  matchScores: 'setId',
})

db.version(2).stores({
  sets: 'id, title, updatedAt',
  cards: 'id, setId, dueAt, [setId+dueAt]',
  matchScores: 'setId',
  profile: 'id',
})

export function newId(): string {
  return crypto.randomUUID()
}
