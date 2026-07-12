import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createSet, addCards, importSet } from '../lib/repo'
import { parseBulk, validateSetExport, type ParsedPair } from '../lib/importExport'

export default function CreateSet() {
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [term, setTerm] = useState('')
  const [definition, setDefinition] = useState('')
  const [bulkText, setBulkText] = useState('')
  const [pending, setPending] = useState<ParsedPair[]>([])
  const [error, setError] = useState('')

  const bulkPreview = useMemo(() => parseBulk(bulkText), [bulkText])

  function addSingle(e: React.FormEvent) {
    e.preventDefault()
    const t = term.trim()
    const d = definition.trim()
    if (!t || !d) return
    setPending((p) => [...p, { term: t, definition: d }])
    setTerm('')
    setDefinition('')
  }

  function addBulk() {
    if (bulkPreview.length === 0) return
    setPending((p) => [...p, ...bulkPreview])
    setBulkText('')
  }

  async function onCreate() {
    const t = title.trim()
    if (!t) {
      setError('Give the set a title first.')
      return
    }
    const set = await createSet(t)
    if (pending.length > 0) await addCards(set.id, pending)
    navigate(`/set/${set.id}`)
  }

  async function onImportFile(file: File) {
    setError('')
    try {
      const data = validateSetExport(JSON.parse(await file.text()))
      const set = await importSet(data)
      navigate(`/set/${set.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Import failed')
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-baseline justify-between">
        <h1 className="text-2xl font-bold">Create a set</h1>
        <label className="cursor-pointer text-sm font-medium text-indigo-600 hover:underline dark:text-indigo-400">
          …or import a JSON export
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
      </div>
      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Set title…"
        autoFocus
        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-lg focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
      />

      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-slate-600 dark:text-slate-400">Add cards one at a time</h2>
        <form onSubmit={addSingle} className="flex flex-wrap gap-2">
          <input
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Term"
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          />
          <input
            value={definition}
            onChange={(e) => setDefinition(e.target.value)}
            placeholder="Definition"
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          />
          <button className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700">
            Add
          </button>
        </form>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-slate-600 dark:text-slate-400">Or paste many at once</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          One card per line — <code>term : definition</code> or <code>term[TAB]definition</code>{' '}
          (straight from a spreadsheet).
        </p>
        <textarea
          value={bulkText}
          onChange={(e) => setBulkText(e.target.value)}
          rows={8}
          placeholder={'hola : hello\nadiós : goodbye'}
          className="w-full rounded-lg border border-slate-300 bg-white p-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-900"
        />
        <button
          onClick={addBulk}
          disabled={bulkPreview.length === 0}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium hover:bg-slate-100 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700"
        >
          Add {bulkPreview.length || 'parsed'} card{bulkPreview.length === 1 ? '' : 's'}
        </button>
      </section>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-slate-600 dark:text-slate-400">
          Cards in this set ({pending.length})
        </h2>
        <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {pending.map((p, i) => (
            <li key={i} className="flex items-center gap-3 p-2.5 text-sm">
              <span className="flex-1 font-medium">{p.term}</span>
              <span className="flex-1 text-slate-600 dark:text-slate-400">{p.definition}</span>
              <button
                onClick={() => setPending((prev) => prev.filter((_, j) => j !== i))}
                className="text-xs font-medium text-slate-400 hover:text-red-600 dark:hover:text-red-400"
              >
                remove
              </button>
            </li>
          ))}
          {pending.length === 0 && (
            <li className="p-3 text-sm text-slate-500 dark:text-slate-400">
              No cards yet — you can also add cards after creating the set.
            </li>
          )}
        </ul>
      </section>

      <button
        onClick={() => void onCreate()}
        className="w-full rounded-lg bg-indigo-600 px-5 py-3 font-semibold text-white hover:bg-indigo-700"
      >
        Create set{pending.length > 0 ? ` with ${pending.length} cards` : ''}
      </button>
    </div>
  )
}
