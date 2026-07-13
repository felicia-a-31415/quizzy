export type Card = {
  id: string
  setId: string
  // term/definition may contain whitelisted inline HTML (see lib/richtext.ts)
  term: string
  definition: string
  image?: string // data URL attached from the create-set editor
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
  description?: string
  createdAt: number
  updatedAt: number
}

export type MatchScore = {
  setId: string
  bestMs: number
}

/** Locally persisted Google profile; singleton row keyed by id = 'me'. */
export type UserProfile = {
  id: 'me'
  sub: string // Google account id the local data is bound to
  name: string
  email: string
  picture?: string
  signedInAt: number
}
