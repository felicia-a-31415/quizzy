import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { applyAnswer, dueCards } from '../lib/leitner'
import RichText from '../components/RichText'
import type { Card } from '../types'

export default function Review() {
  const allCards = useLiveQuery(() => db.cards.toArray(), [])
  const sets = useLiveQuery(() => db.sets.toArray(), [])
  const [queue, setQueue] = useState<Card[] | null>(null)
  const [index, setIndex] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const [doneCount, setDoneCount] = useState(0)

  if (allCards === undefined || sets === undefined) return null

  const due = dueCards(allCards)
  const setTitle = (setId: string) => sets.find((s) => s.id === setId)?.title ?? '?'

  function start() {
    setQueue(due)
    setIndex(0)
    setRevealed(false)
    setDoneCount(0)
  }

  async function grade(correct: boolean) {
    if (!queue) return
    const card = queue[index]
    await db.cards.update(card.id, applyAnswer(card, correct))
    setDoneCount((n) => n + 1)
    setRevealed(false)
    setIndex((i) => i + 1)
  }

  const reviewing = queue !== null && index < queue.length
  const card = reviewing ? queue[index] : null

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold">Review</h1>

      {card ? (
        <div className="space-y-4">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {index + 1} / {queue!.length} · {setTitle(card.setId)} · box {card.box}
          </p>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
            <p className="text-xl font-medium"><RichText text={card.term} /></p>
            {revealed && (
              <p className="mt-4 text-lg text-indigo-700 dark:text-indigo-300">
                <RichText text={card.definition} />
              </p>
            )}
          </div>
          {revealed ? (
            <div className="flex justify-center gap-3">
              <button
                onClick={() => grade(false)}
                className="rounded-lg border border-red-300 dark:border-red-700 bg-red-50 dark:bg-red-950 px-5 py-2.5 font-semibold text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900"
              >
                Missed it
              </button>
              <button
                onClick={() => grade(true)}
                className="rounded-lg border border-emerald-300 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950 px-5 py-2.5 font-semibold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900"
              >
                Knew it
              </button>
            </div>
          ) : (
            <div className="flex justify-center">
              <button
                onClick={() => setRevealed(true)}
                className="rounded-lg bg-indigo-600 px-5 py-2.5 font-semibold text-white hover:bg-indigo-700"
              >
                Show answer
              </button>
            </div>
          )}
        </div>
      ) : queue !== null ? (
        <div className="space-y-3 rounded-xl border border-emerald-200 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950 p-6">
          <p className="text-lg font-semibold text-emerald-800 dark:text-emerald-200">
            Review done — {doneCount} card{doneCount === 1 ? '' : 's'} reviewed. 🎉
          </p>
          <Link to="/" className="text-sm font-medium text-indigo-600">
            ← back home
          </Link>
        </div>
      ) : due.length === 0 ? (
        <p className="text-slate-500 dark:text-slate-400">
          Nothing due right now. Study a set in Learn or Test mode and cards will get scheduled
          here.
        </p>
      ) : (
        <div className="space-y-4">
          <p className="text-slate-600 dark:text-slate-400">
            <strong>{due.length}</strong> card{due.length === 1 ? '' : 's'} due, weakest first:
          </p>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            {due.slice(0, 20).map((c) => (
              <li key={c.id} className="flex items-center gap-3 p-3 text-sm">
                <span className="rounded bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 text-xs text-slate-500 dark:text-slate-400">box {c.box}</span>
                <span className="font-medium"><RichText text={c.term} /></span>
                <span className="ml-auto text-xs text-slate-400">{setTitle(c.setId)}</span>
              </li>
            ))}
            {due.length > 20 && (
              <li className="p-3 text-xs text-slate-400">…and {due.length - 20} more</li>
            )}
          </ul>
          <button onClick={start} className="rounded-lg bg-indigo-600 px-5 py-2.5 font-semibold text-white hover:bg-indigo-700">
            Start review
          </button>
        </div>
      )}
    </div>
  )
}
