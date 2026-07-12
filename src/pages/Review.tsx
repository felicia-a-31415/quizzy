import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { applyAnswer, dueCards } from '../lib/leitner'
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
          <p className="text-xs text-slate-500">
            {index + 1} / {queue!.length} · {setTitle(card.setId)} · box {card.box}
          </p>
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
            <p className="text-xl font-medium">{card.term}</p>
            {revealed && <p className="mt-4 text-lg text-indigo-700">{card.definition}</p>}
          </div>
          {revealed ? (
            <div className="flex justify-center gap-3">
              <button
                onClick={() => grade(false)}
                className="rounded-lg border border-red-300 bg-red-50 px-5 py-2.5 font-semibold text-red-700 hover:bg-red-100"
              >
                Missed it
              </button>
              <button
                onClick={() => grade(true)}
                className="rounded-lg border border-emerald-300 bg-emerald-50 px-5 py-2.5 font-semibold text-emerald-700 hover:bg-emerald-100"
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
        <div className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-6">
          <p className="text-lg font-semibold text-emerald-800">
            Review done — {doneCount} card{doneCount === 1 ? '' : 's'} reviewed. 🎉
          </p>
          <Link to="/" className="text-sm font-medium text-indigo-600">
            ← back home
          </Link>
        </div>
      ) : due.length === 0 ? (
        <p className="text-slate-500">
          Nothing due right now. Study a set in Learn or Test mode and cards will get scheduled
          here.
        </p>
      ) : (
        <div className="space-y-4">
          <p className="text-slate-600">
            <strong>{due.length}</strong> card{due.length === 1 ? '' : 's'} due, weakest first:
          </p>
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
            {due.slice(0, 20).map((c) => (
              <li key={c.id} className="flex items-center gap-3 p-3 text-sm">
                <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-500">box {c.box}</span>
                <span className="font-medium">{c.term}</span>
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
