export type Card = {
  id: string
  setId: string
  term: string
  definition: string
  starred: boolean
  // cross-session mastery state (Leitner)
  box: number // 0..5, 0 = new/unlearned
  dueAt: number // epoch ms
  lastResult?: 'correct' | 'incorrect'
  seenCount: number
}

export type StudySet = {
  id: string
  title: string
  createdAt: number
  updatedAt: number
}

export type MatchScore = {
  setId: string
  bestMs: number
}
