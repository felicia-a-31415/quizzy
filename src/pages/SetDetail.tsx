import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { addCards, deleteSet, makeCard, renameSet, touchSet } from '../lib/repo'
import { exportSet, parseTabSeparated } from '../lib/importExport'
import Flashcards from '../components/Flashcards'
import RichText from '../components/RichText'
import type { Card } from '../types'

export default function SetDetail() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const set = useLiveQuery(() => db.sets.get(id), [id])
  const cards = useLiveQuery(() => db.cards.where('setId').equals(id).toArray(), [id])

  const [renaming, setRenaming] = useState(false)
  const [newTerm, setNewTerm] = useState('')
  const [newDef, setNewDef] = useState('')
  const [bulkText, setBulkText] = useState('')
  const [showBulk, setShowBulk] = useState(false)
  const [studying, setStudying] = useState(false)

  if (set === undefined || cards === undefined) return null
  if (!set) return <p className="text-slate-500 dark:text-slate-400">Set not found.</p>

  async function onAddCard(e: React.FormEvent) {
    e.preventDefault()
    const term = newTerm.trim()
    const definition = newDef.trim()
    if (!term || !definition) return
    await db.cards.add(makeCard(id, term, definition))
    await touchSet(id)
    setNewTerm('')
    setNewDef('')
  }

  async function onBulkImport() {
    const pairs = parseTabSeparated(bulkText)
    if (pairs.length === 0) return
    await addCards(id, pairs)
    setBulkText('')
    setShowBulk(false)
  }

  function onExport() {
    if (!set || !cards) return
    const blob = new Blob([JSON.stringify(exportSet(set, cards), null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `${set.title.replace(/[^\w-]+/g, '_')}.json`
    a.click()
    URL.revokeObjectURL(url)
  }

  async function onDeleteSet() {
    if (!confirm(`Delete "${set?.title}" and all its cards?`)) return
    await deleteSet(id)
    navigate('/')
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        {renaming ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault()
              const t = new FormData(e.currentTarget).get('title')?.toString().trim()
              if (t) await renameSet(id, t)
              setRenaming(false)
            }}
            className="flex gap-2"
          >
            <input
              name="title"
              defaultValue={set.title}
              autoFocus
              className="rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-lg font-bold"
            />
            <button className="text-sm font-medium text-indigo-600">Save</button>
          </form>
        ) : (
          <h1 className="text-2xl font-bold">
            {set.title}{' '}
            <button
              onClick={() => setRenaming(true)}
              className="align-middle text-sm font-medium text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400"
            >
              rename
            </button>
          </h1>
        )}
        <div className="ml-auto flex gap-2 text-sm">
          <button onClick={onExport} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 font-medium hover:bg-slate-100 dark:hover:bg-slate-800">
            Export JSON
          </button>
          <button onClick={onDeleteSet} className="rounded-lg border border-red-200 dark:border-red-800 bg-white dark:bg-slate-900 px-3 py-1.5 font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950">
            Delete set
          </button>
        </div>
      </div>

      {set.description && (
        <p className="text-sm text-slate-500 dark:text-slate-400">{set.description}</p>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setStudying((s) => !s)}
          disabled={cards.length === 0}
          className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
        >
          {studying ? 'Close flashcards' : 'Flashcards'}
        </button>
        <Link to={`/set/${id}/learn`} className="rounded-lg bg-white dark:bg-slate-900 px-4 py-2 text-sm font-semibold text-indigo-700 dark:text-indigo-300 ring-1 ring-indigo-200 dark:ring-indigo-800 hover:bg-indigo-50 dark:hover:bg-indigo-950">
          Learn
        </Link>
        <Link to={`/set/${id}/test`} className="rounded-lg bg-white dark:bg-slate-900 px-4 py-2 text-sm font-semibold text-indigo-700 dark:text-indigo-300 ring-1 ring-indigo-200 dark:ring-indigo-800 hover:bg-indigo-50 dark:hover:bg-indigo-950">
          Test
        </Link>
        <Link to={`/set/${id}/match`} className="rounded-lg bg-white dark:bg-slate-900 px-4 py-2 text-sm font-semibold text-indigo-700 dark:text-indigo-300 ring-1 ring-indigo-200 dark:ring-indigo-800 hover:bg-indigo-50 dark:hover:bg-indigo-950">
          Match
        </Link>
      </div>

      {studying && cards.length > 0 && <Flashcards cards={cards} />}

      <section className="space-y-3">
        <form onSubmit={onAddCard} className="flex flex-wrap gap-2">
          <input
            value={newTerm}
            onChange={(e) => setNewTerm(e.target.value)}
            placeholder="Term"
            className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
          />
          <input
            value={newDef}
            onChange={(e) => setNewDef(e.target.value)}
            placeholder="Definition"
            className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
          />
          <button className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
            Add card
          </button>
          <button
            type="button"
            onClick={() => setShowBulk((s) => !s)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-2 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Bulk import
          </button>
        </form>

        {showBulk && (
          <div className="space-y-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              One card per line: <code>term : definition</code> or <code>term[TAB]definition</code>{' '}
              (paste straight from a spreadsheet or Quizlet export).
            </p>
            <textarea
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              rows={8}
              className="w-full rounded-lg border border-slate-300 bg-white p-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-900"
              placeholder={'hola : hello\nadiós : goodbye'}
            />
            <button
              onClick={onBulkImport}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              Import {parseTabSeparated(bulkText).length || ''} cards
            </button>
          </div>
        )}

        <ul className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          {cards.map((card) => (
            <CardRow key={card.id} card={card} />
          ))}
          {cards.length === 0 && (
            <li className="p-4 text-sm text-slate-500 dark:text-slate-400">No cards yet — add one or bulk import.</li>
          )}
        </ul>
      </section>
    </div>
  )
}

function CardRow({ card }: { card: Card }) {
  const [editing, setEditing] = useState(false)

  async function onSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    const term = fd.get('term')?.toString().trim()
    const definition = fd.get('definition')?.toString().trim()
    if (term && definition) {
      await db.cards.update(card.id, { term, definition })
      await touchSet(card.setId)
    }
    setEditing(false)
  }

  return (
    <li className="flex items-center gap-3 p-3">
      <button
        onClick={() => db.cards.update(card.id, { starred: !card.starred })}
        title={card.starred ? 'Unstar' : 'Star'}
        className={`text-lg ${card.starred ? 'text-amber-400' : 'text-slate-300 hover:text-amber-300 dark:hover:text-amber-500'}`}
      >
        ★
      </button>
      {editing ? (
        <form onSubmit={onSave} className="flex flex-1 gap-2">
          <input name="term" defaultValue={card.term} autoFocus className="flex-1 rounded border border-slate-300 dark:border-slate-700 px-2 py-1 text-sm" />
          <input name="definition" defaultValue={card.definition} className="flex-1 rounded border border-slate-300 dark:border-slate-700 px-2 py-1 text-sm" />
          <button className="text-sm font-medium text-indigo-600">Save</button>
        </form>
      ) : (
        <>
          <span className="flex-1 text-sm font-medium"><RichText text={card.term} /></span>
          <span className="flex-1 text-sm text-slate-600 dark:text-slate-400">
            <RichText text={card.definition} />
            {card.image && (
              <img src={card.image} alt="" className="mt-1 h-10 w-14 rounded border border-slate-200 object-cover dark:border-slate-700" />
            )}
          </span>
          <span className="hidden text-xs text-slate-400 sm:inline" title="Leitner box">
            box {card.box}
          </span>
          <button onClick={() => setEditing(true)} className="text-xs font-medium text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400">
            edit
          </button>
          <button
            onClick={async () => {
              await db.cards.delete(card.id)
              await touchSet(card.setId)
            }}
            className="text-xs font-medium text-slate-400 hover:text-red-600 dark:hover:text-red-400"
          >
            delete
          </button>
        </>
      )}
    </li>
  )
}
