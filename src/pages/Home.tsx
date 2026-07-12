import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { createSet, importSet } from '../lib/repo'
import { validateSetExport } from '../lib/importExport'
import { masteryPercent } from '../lib/leitner'

export default function Home() {
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [importError, setImportError] = useState('')

  const sets = useLiveQuery(() => db.sets.orderBy('updatedAt').reverse().toArray(), [])
  const cards = useLiveQuery(() => db.cards.toArray(), [])
  const dueCount = useLiveQuery(() => db.cards.where('dueAt').belowOrEqual(Date.now()).count(), [])

  async function onCreate(e: React.FormEvent) {
    e.preventDefault()
    const t = title.trim()
    if (!t) return
    const set = await createSet(t)
    setTitle('')
    navigate(`/set/${set.id}`)
  }

  async function onImportFile(file: File) {
    setImportError('')
    try {
      const data = validateSetExport(JSON.parse(await file.text()))
      const set = await importSet(data)
      navigate(`/set/${set.id}`)
    } catch (err) {
      setImportError(err instanceof Error ? err.message : 'Import failed')
    }
  }

  return (
    <div className="space-y-6">
      <form onSubmit={onCreate} className="flex flex-wrap gap-2">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="New set title…"
          className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
        <button
          type="submit"
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          Create set
        </button>
        <label className="cursor-pointer rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100">
          Import JSON
          <input
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) void onImportFile(f)
              e.target.value = ''
            }}
          />
        </label>
      </form>
      {importError && <p className="text-sm text-red-600">Import failed: {importError}</p>}

      {(dueCount ?? 0) > 0 && (
        <Link
          to="/review"
          className="block rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-800 hover:bg-amber-100"
        >
          {dueCount} card{dueCount === 1 ? '' : 's'} due for review →
        </Link>
      )}

      {sets && sets.length === 0 && (
        <p className="text-slate-500">No sets yet. Create one above or import a JSON export.</p>
      )}

      <ul className="grid gap-3 sm:grid-cols-2">
        {sets?.map((set) => {
          const setCards = cards?.filter((c) => c.setId === set.id) ?? []
          const mastery = masteryPercent(setCards)
          return (
            <li key={set.id}>
              <Link
                to={`/set/${set.id}`}
                className="block rounded-xl border border-slate-200 bg-white p-4 shadow-sm hover:border-indigo-300"
              >
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-semibold">{set.title}</span>
                  <span className="text-xs text-slate-500">{setCards.length} cards</span>
                </div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${mastery}%` }}
                  />
                </div>
                <p className="mt-1 text-xs text-slate-500">{mastery}% mastered</p>
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
