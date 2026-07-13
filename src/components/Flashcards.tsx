import { useEffect, useMemo, useState } from 'react'
import { db } from '../db'
import { shuffle } from '../lib/shuffle'
import RichText from './RichText'
import type { Card } from '../types'

type Side = 'term' | 'definition'

export default function Flashcards({ cards }: { cards: Card[] }) {
  const [order, setOrder] = useState<string[] | null>(null) // null = set order
  const [index, setIndex] = useState(0)
  const [flipped, setFlipped] = useState(false)
  const [front, setFront] = useState<Side>('term')
  const [starredOnly, setStarredOnly] = useState(false)

  const deck = useMemo(() => {
    let d = cards
    if (starredOnly) d = d.filter((c) => c.starred)
    if (order) {
      const byId = new Map(d.map((c) => [c.id, c]))
      d = order.map((id) => byId.get(id)).filter((c): c is Card => !!c)
    }
    return d
  }, [cards, order, starredOnly])

  const card = deck[Math.min(index, deck.length - 1)]

  useEffect(() => {
    if (index >= deck.length) setIndex(Math.max(0, deck.length - 1))
  }, [deck.length, index])

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return
      if (e.key === 'ArrowRight') {
        setIndex((i) => Math.min(deck.length - 1, i + 1))
        setFlipped(false)
      } else if (e.key === 'ArrowLeft') {
        setIndex((i) => Math.max(0, i - 1))
        setFlipped(false)
      } else if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault()
        setFlipped((f) => !f)
      } else if (e.key.toLowerCase() === 's' && card) {
        void db.cards.update(card.id, { starred: !card.starred })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [deck.length, card])

  if (deck.length === 0) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 text-sm text-slate-500 dark:text-slate-400">
        {starredOnly ? 'No starred cards.' : 'No cards.'}{' '}
        {starredOnly && (
          <button onClick={() => setStarredOnly(false)} className="font-medium text-indigo-600">
            Show all
          </button>
        )}
      </div>
    )
  }

  const back: Side = front === 'term' ? 'definition' : 'term'

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <button
          onClick={() => {
            setOrder(shuffle(deck.map((c) => c.id)))
            setIndex(0)
            setFlipped(false)
          }}
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          Shuffle
        </button>
        {order && (
          <button
            onClick={() => {
              setOrder(null)
              setIndex(0)
              setFlipped(false)
            }}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Original order
          </button>
        )}
        <button
          onClick={() => {
            setFront((s) => (s === 'term' ? 'definition' : 'term'))
            setFlipped(false)
          }}
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          Front: {front}
        </button>
        <label className="flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-400">
          <input
            type="checkbox"
            checked={starredOnly}
            onChange={(e) => {
              setStarredOnly(e.target.checked)
              setIndex(0)
              setFlipped(false)
            }}
          />
          ★ starred only
        </label>
        <span className="ml-auto text-slate-500 dark:text-slate-400">
          {index + 1} / {deck.length}
        </span>
      </div>

      <div className="flip-card h-64 select-none" onClick={() => setFlipped((f) => !f)}>
        <div className={`flip-card-inner relative h-full w-full ${flipped ? 'flipped' : ''}`}>
          <div className="flip-face absolute inset-0 flex items-center justify-center rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-xl font-medium shadow-sm">
            <RichText text={card[front]} />
            {card.starred && <span className="absolute right-4 top-3 text-amber-400">★</span>}
          </div>
          <div className="flip-face flip-back absolute inset-0 flex items-center justify-center rounded-2xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950 p-8 text-center text-xl font-medium shadow-sm">
            <RichText text={card[back]} />
            {card.starred && <span className="absolute right-4 top-3 text-amber-400">★</span>}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-center gap-3">
        <button
          onClick={() => {
            setIndex((i) => Math.max(0, i - 1))
            setFlipped(false)
          }}
          disabled={index === 0}
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
        >
          ← Prev
        </button>
        <button
          onClick={() => db.cards.update(card.id, { starred: !card.starred })}
          className={`rounded-lg border px-4 py-2 text-sm font-medium ${card.starred ? 'border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950 text-amber-700 dark:text-amber-300' : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800'}`}
        >
          ★ Star
        </button>
        <button
          onClick={() => {
            setIndex((i) => Math.min(deck.length - 1, i + 1))
            setFlipped(false)
          }}
          disabled={index === deck.length - 1}
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40"
        >
          Next →
        </button>
      </div>
      <p className="text-center text-xs text-slate-400">
        ← → navigate · space flips · S stars
      </p>
    </div>
  )
}
