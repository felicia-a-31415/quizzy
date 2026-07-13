import { useMemo, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { applyAnswer } from '../lib/leitner'
import {
  applyLearnAnswer,
  initLearn,
  isDone,
  pickNext,
  questionKindFor,
  sessionProgress,
  type LearnState,
} from '../lib/learn'
import { normalize } from '../lib/quiz'
import { sample, shuffle } from '../lib/shuffle'
import RichText from '../components/RichText'
import type { Card } from '../types'

type UiQuestion =
  | { kind: 'mc'; card: Card; options: string[] }
  | { kind: 'tf'; card: Card; shown: string; isTrue: boolean }
  | { kind: 'written'; card: Card }

type Feedback = { correct: boolean; expected: string } | null

function buildQuestion(card: Card, all: Card[], kind: 'mc' | 'tf' | 'written'): UiQuestion {
  const others = all.filter((c) => c.id !== card.id && c.definition !== card.definition)
  if (kind === 'written' || others.length === 0) return { kind: 'written', card }
  if (kind === 'mc') {
    const distractors = sample(others, 3).map((c) => c.definition)
    return { kind: 'mc', card, options: shuffle([card.definition, ...distractors]) }
  }
  const isTrue = Math.random() < 0.5
  return { kind: 'tf', card, shown: isTrue ? card.definition : sample(others, 1)[0].definition, isTrue }
}

export default function Learn() {
  const { id = '' } = useParams()
  const set = useLiveQuery(() => db.sets.get(id), [id])
  const cards = useLiveQuery(() => db.cards.where('setId').equals(id).toArray(), [id])

  const [state, setState] = useState<LearnState | null>(null)
  const [question, setQuestion] = useState<UiQuestion | null>(null)
  const [feedback, setFeedback] = useState<Feedback>(null)
  const [typed, setTyped] = useState('')
  const wrongEver = useRef(new Map<string, number>())
  const persisted = useRef(false)
  const cardsRef = useRef<Card[]>([])
  cardsRef.current = cards ?? []

  const total = cards?.length ?? 0
  const progress = useMemo(() => (state ? sessionProgress(state, total) : 0), [state, total])

  if (set === undefined || cards === undefined) return null
  if (!set) return <p className="text-slate-500 dark:text-slate-400">Set not found.</p>

  function nextQuestion(s: LearnState) {
    const term = pickNext(s)
    if (!term) {
      setQuestion(null)
      return
    }
    const card = cardsRef.current.find((c) => c.id === term.cardId)
    if (!card) return
    setQuestion(buildQuestion(card, cardsRef.current, questionKindFor(term)))
    setTyped('')
  }

  function start() {
    if (!cards || cards.length === 0) return
    wrongEver.current = new Map()
    persisted.current = false
    const s = initLearn(shuffle(cards))
    setState(s)
    setFeedback(null)
    nextQuestion(s)
  }

  async function persistResults(s: LearnState) {
    if (persisted.current || !isDone(s)) return
    persisted.current = true
    const now = Date.now()
    await db.transaction('rw', db.cards, async () => {
      for (const cardId of s.learned) {
        const card = cardsRef.current.find((c) => c.id === cardId)
        if (!card) continue
        const correct = (wrongEver.current.get(cardId) ?? 0) === 0
        await db.cards.update(cardId, applyAnswer(card, correct, now))
      }
    })
  }

  async function answer(correct: boolean, expected: string) {
    if (!state || !question) return
    if (!correct) {
      wrongEver.current.set(question.card.id, (wrongEver.current.get(question.card.id) ?? 0) + 1)
    }
    const next = applyLearnAnswer(state, question.card.id, correct)
    // finish the IndexedDB writes before rendering the session-complete state
    if (isDone(next)) await persistResults(next)
    setState(next)
    setFeedback({ correct, expected })
  }

  function continueAfterFeedback() {
    if (!state) return
    setFeedback(null)
    nextQuestion(state)
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-bold">Learn — {set.title}</h1>
        <Link to={`/set/${id}`} className="text-sm font-medium text-indigo-600">
          ← back to set
        </Link>
      </div>

      {cards.length === 0 ? (
        <p className="text-slate-500 dark:text-slate-400">Add some cards first.</p>
      ) : state === null ? (
        <div className="space-y-3">
          <p className="text-slate-600 dark:text-slate-400">
            Adaptive session: multiple choice first, then written. Each term must be answered
            correctly twice; misses send it back to the start.
          </p>
          <button onClick={start} className="rounded-lg bg-indigo-600 px-5 py-2.5 font-semibold text-white hover:bg-indigo-700">
            Start Learn
          </button>
        </div>
      ) : (
        <>
          <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-indigo-500 transition-all"
              style={{ width: `${Math.round(progress * 100)}%` }}
            />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {state.learned.length} / {total} mastered · {Math.round(progress * 100)}%
          </p>

          {isDone(state) ? (
            <div className="space-y-3 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950 p-6">
              <p className="text-xl font-semibold text-emerald-800 dark:text-emerald-200">100% — set mastered! 🎉</p>
              <p className="text-sm text-emerald-700 dark:text-emerald-300">
                Progress saved to your review schedule.
              </p>
              <button onClick={start} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
                Study again
              </button>
            </div>
          ) : feedback ? (
            <div
              className={`space-y-3 rounded-xl border p-6 ${feedback.correct ? 'border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950' : 'border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950'}`}
            >
              <p className={`font-semibold ${feedback.correct ? 'text-emerald-700 dark:text-emerald-300' : 'text-red-700 dark:text-red-300'}`}>
                {feedback.correct ? 'Correct!' : 'Incorrect'}
              </p>
              {!feedback.correct && (
                <p className="text-sm text-slate-700 dark:text-slate-300">
                  Correct answer: <strong><RichText text={feedback.expected} /></strong>
                </p>
              )}
              <button
                autoFocus
                onClick={continueAfterFeedback}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Continue
              </button>
            </div>
          ) : question ? (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6">
              {question.kind === 'mc' && (
                <>
                  <p className="mb-4 text-lg font-medium"><RichText text={question.card.term} /></p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {question.options.map((opt) => (
                      <button
                        key={opt}
                        onClick={() => answer(opt === question.card.definition, question.card.definition)}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-3 text-left text-sm hover:border-indigo-400 dark:hover:border-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-950"
                      >
                        <RichText text={opt} />
                      </button>
                    ))}
                  </div>
                </>
              )}
              {question.kind === 'tf' && (
                <>
                  <p className="mb-4 text-lg font-medium">
                    <RichText text={question.card.term} /> = <em><RichText text={question.shown} /></em>
                  </p>
                  <div className="flex gap-2">
                    {[true, false].map((v) => (
                      <button
                        key={String(v)}
                        onClick={() => answer(v === question.isTrue, question.card.definition)}
                        className="rounded-lg border border-slate-300 dark:border-slate-700 px-6 py-3 text-sm font-medium hover:border-indigo-400 dark:hover:border-indigo-500 hover:bg-indigo-50 dark:hover:bg-indigo-950"
                      >
                        {v ? 'True' : 'False'}
                      </button>
                    ))}
                  </div>
                </>
              )}
              {question.kind === 'written' && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault()
                    answer(normalize(typed) === normalize(question.card.definition), question.card.definition)
                  }}
                >
                  <p className="mb-4 text-lg font-medium"><RichText text={question.card.term} /></p>
                  <div className="flex gap-2">
                    <input
                      value={typed}
                      onChange={(e) => setTyped(e.target.value)}
                      autoFocus
                      placeholder="Type the definition…"
                      className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm"
                    />
                    <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
                      Answer
                    </button>
                  </div>
                </form>
              )}
            </div>
          ) : null}
        </>
      )}
    </div>
  )
}
