import { Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { masteryPercent } from '../lib/leitner'

export default function Home() {
  const sets = useLiveQuery(() => db.sets.orderBy('updatedAt').reverse().toArray(), [])
  const cards = useLiveQuery(() => db.cards.toArray(), [])
  const dueCount = useLiveQuery(() => db.cards.where('dueAt').belowOrEqual(Date.now()).count(), [])

  return (
    <div className="space-y-6">
      {(dueCount ?? 0) > 0 && (
        <Link
          to="/review"
          className="block rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800 hover:bg-amber-100 dark:border-amber-700 dark:bg-amber-950 dark:text-amber-300 dark:hover:bg-amber-900"
        >
          {dueCount} card{dueCount === 1 ? '' : 's'} due for review →
        </Link>
      )}

      {sets && sets.length === 0 && (
        <p className="text-slate-500 dark:text-slate-400">
          No sets yet — press the <strong>+</strong> button in the top-right corner to create or
          import one.
        </p>
      )}

      <ul className="grid gap-3 sm:grid-cols-2">
        {sets?.map((set) => {
          const setCards = cards?.filter((c) => c.setId === set.id) ?? []
          const mastery = masteryPercent(setCards)
          return (
            <li key={set.id}>
              <Link
                to={`/set/${set.id}`}
                className="block rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-600"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold">{set.title}</span>
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    {setCards.length} cards
                  </span>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${mastery}%` }}
                  />
                </div>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{mastery}% mastered</p>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
