import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { createSet, addCards, importSet } from '../lib/repo'
import { parseBulk, validateSetExport } from '../lib/importExport'
import { sanitizeRich, stripRich } from '../lib/richtext'

type Row = { id: string; term: string; definition: string; image?: string }

const newRow = (): Row => ({ id: crypto.randomUUID(), term: '', definition: '' })

export default function CreateSet() {
  const navigate = useNavigate()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [visibility, setVisibility] = useState<'public' | 'private'>('public')
  const [rows, setRows] = useState<Row[]>(() => [newRow(), newRow()])
  const [showImport, setShowImport] = useState(false)
  const [bulkText, setBulkText] = useState('')
  const [error, setError] = useState('')
  const dragIndex = useRef<number | null>(null)

  const bulkPreview = useMemo(() => parseBulk(bulkText), [bulkText])

  function updateRow(id: string, patch: Partial<Row>) {
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)))
  }

  function removeRow(id: string) {
    setRows((rs) => (rs.length > 1 ? rs.filter((r) => r.id !== id) : rs))
  }

  function addBulk() {
    if (bulkPreview.length === 0) return
    setRows((rs) => {
      const filled = bulkPreview.map((p) => ({ ...newRow(), ...p }))
      // replace still-empty trailing rows rather than stacking blanks on top
      const kept = rs.filter((r) => stripRich(r.term).trim() || stripRich(r.definition).trim() || r.image)
      return [...kept, ...filled]
    })
    setBulkText('')
    setShowImport(false)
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

  function onDragStart(index: number) {
    dragIndex.current = index
  }

  function onDragEnter(index: number) {
    const from = dragIndex.current
    if (from === null || from === index) return
    setRows((rs) => {
      const next = [...rs]
      const [moved] = next.splice(from, 1)
      next.splice(index, 0, moved)
      return next
    })
    dragIndex.current = index
  }

  async function onCreate(practice: boolean) {
    const t = title.trim()
    if (!t) {
      setError('Give the set a title first.')
      return
    }
    setError('')
    const pairs = rows
      .map((r) => ({
        term: sanitizeRich(r.term).trim(),
        definition: sanitizeRich(r.definition).trim(),
        image: r.image,
      }))
      .filter((p) => stripRich(p.term).trim() && stripRich(p.definition).trim())
    const set = await createSet(t, description.trim() || undefined)
    if (pairs.length > 0) await addCards(set.id, pairs)
    navigate(practice ? `/set/${set.id}/learn` : `/set/${set.id}`)
  }

  const actionButtons = (
    <div className="flex items-center gap-2">
      <button
        onClick={() => void onCreate(false)}
        className="rounded-lg px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800"
      >
        Create
      </button>
      <button
        onClick={() => void onCreate(true)}
        className="rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
      >
        Create and practice
      </button>
    </div>
  )

  return (
    <div className="space-y-5">
      {/* page header with sticky actions */}
      <div className="sticky top-0 z-20 -mx-4 flex items-start justify-between gap-4 border-b border-slate-200 bg-slate-50/95 px-4 py-4 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95">
        <div>
          <h1 className="text-2xl font-bold">Create a new flashcard set</h1>
          <button
            onClick={() => setVisibility((v) => (v === 'public' ? 'private' : 'public'))}
            title="Toggle visibility"
            className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-3 py-1 text-xs font-medium text-slate-600 hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:border-indigo-500"
          >
            <span aria-hidden>{visibility === 'public' ? '🌐' : '🔒'}</span>
            {visibility === 'public' ? 'Public' : 'Private'}
          </button>
        </div>
        {actionButtons}
      </div>

      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      {/* stacked blocky inputs */}
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="Title"
        autoFocus
        className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-lg font-medium focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
      />
      <input
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="Add a description…"
        className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-sm focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900"
      />

      {/* utility row */}
      <div className="flex items-center">
        <button
          onClick={() => setShowImport((s) => !s)}
          className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:hover:bg-slate-800"
        >
          + Import
        </button>
      </div>

      {showImport && (
        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            One card per line — <code>term : definition</code> or <code>term[TAB]definition</code>{' '}
            (straight from a spreadsheet).
          </p>
          <textarea
            value={bulkText}
            onChange={(e) => setBulkText(e.target.value)}
            rows={6}
            placeholder={'hola : hello\nadiós : goodbye'}
            className="w-full rounded-lg border border-slate-300 bg-white p-2 font-mono text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={addBulk}
              disabled={bulkPreview.length === 0}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
            >
              Add {bulkPreview.length || 'parsed'} card{bulkPreview.length === 1 ? '' : 's'}
            </button>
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
        </div>
      )}

      {/* flashcard rows */}
      <div className="space-y-4">
        {rows.map((row, i) => (
          <CardRow
            key={row.id}
            row={row}
            index={i}
            canDelete={rows.length > 1}
            onChange={(patch) => updateRow(row.id, patch)}
            onDelete={() => removeRow(row.id)}
            onDragStart={() => onDragStart(i)}
            onDragEnter={() => onDragEnter(i)}
            onDragEnd={() => (dragIndex.current = null)}
          />
        ))}
      </div>

      <button
        onClick={() => setRows((rs) => [...rs, newRow()])}
        className="w-full rounded-xl border border-slate-200 bg-white py-5 text-center text-sm font-bold uppercase tracking-wide hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-900 dark:hover:bg-slate-800"
      >
        <span className="border-b-4 border-indigo-500 pb-1">+ Add a card</span>
      </button>

      <div className="flex justify-end border-t border-slate-200 pt-4 dark:border-slate-800">
        {actionButtons}
      </div>
    </div>
  )
}

function CardRow({
  row,
  index,
  canDelete,
  onChange,
  onDelete,
  onDragStart,
  onDragEnter,
  onDragEnd,
}: {
  row: Row
  index: number
  canDelete: boolean
  onChange: (patch: Partial<Row>) => void
  onDelete: () => void
  onDragStart: () => void
  onDragEnter: () => void
  onDragEnd: () => void
}) {
  const [draggable, setDraggable] = useState(false)

  function onImageFile(file: File) {
    const reader = new FileReader()
    reader.onload = () => onChange({ image: String(reader.result) })
    reader.readAsDataURL(file)
  }

  return (
    <div
      draggable={draggable}
      onDragStart={onDragStart}
      onDragEnter={onDragEnter}
      onDragOver={(e) => e.preventDefault()}
      onDragEnd={() => {
        setDraggable(false)
        onDragEnd()
      }}
      className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2.5 dark:border-slate-800">
        <span className="text-sm font-bold text-slate-400 dark:text-slate-500">{index + 1}</span>
        <div className="flex items-center gap-1">
          <button
            title="Drag to reorder"
            onMouseDown={() => setDraggable(true)}
            onMouseUp={() => setDraggable(false)}
            className="cursor-grab rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 active:cursor-grabbing dark:hover:bg-slate-800 dark:hover:text-slate-300"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
              <path d="M2 5.5h12M2 10.5h12" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </button>
          <button
            title="Delete card"
            onClick={onDelete}
            disabled={!canDelete}
            className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-500 disabled:opacity-30 dark:hover:bg-slate-800"
          >
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden>
              <path
                d="M2.5 4h11M6.5 4V2.5h3V4M4 4l.8 9.5a1 1 0 0 0 1 .9h4.4a1 1 0 0 0 1-.9L12 4M6.5 7v4.5M9.5 7v4.5"
                stroke="currentColor"
                strokeWidth="1.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-6 p-4 pt-5 sm:flex-row sm:items-start">
        <div className="flex-1">
          <RichField value={row.term} onChange={(v) => onChange({ term: v })} placeholder="Enter term" />
          <p className="mt-1.5 text-[0.65rem] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">
            Term
          </p>
        </div>
        <div className="flex flex-1 items-start gap-4">
          <div className="min-w-0 flex-1">
            <RichField
              value={row.definition}
              onChange={(v) => onChange({ definition: v })}
              placeholder="Enter definition"
            />
            <p className="mt-1.5 text-[0.65rem] font-bold uppercase tracking-widest text-slate-400 dark:text-slate-500">
              Definition
            </p>
          </div>
          {row.image ? (
            <div className="relative shrink-0">
              <img src={row.image} alt="" className="h-16 w-20 rounded-lg border border-slate-200 object-cover dark:border-slate-700" />
              <button
                title="Remove image"
                onClick={() => onChange({ image: undefined })}
                className="absolute -right-2 -top-2 flex h-5 w-5 items-center justify-center rounded-full bg-slate-700 text-xs text-white hover:bg-red-600"
              >
                ×
              </button>
            </div>
          ) : (
            <label
              title="Add an image"
              className="flex h-16 w-20 shrink-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-slate-300 text-slate-400 hover:border-indigo-400 hover:text-indigo-500 dark:border-slate-600 dark:hover:border-indigo-500"
            >
              <svg width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden>
                <rect x="1.5" y="1.5" width="15" height="15" rx="2" stroke="currentColor" strokeWidth="1.3" />
                <circle cx="6.5" cy="6.5" r="1.5" fill="currentColor" />
                <path d="M2 13.5 6.5 9l3.5 3.5 2.5-2.5 3.5 3.5" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
              </svg>
              <span className="text-[0.65rem] font-semibold">Image</span>
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0]
                  if (f) onImageFile(f)
                  e.target.value = ''
                }}
              />
            </label>
          )}
        </div>
      </div>
    </div>
  )
}

const HIGHLIGHT = '#fde047'

/**
 * Minimal rich-text field: a contenteditable underline input supporting
 * bold / italic / strikethrough / highlight via keyboard shortcuts
 * (⌘B, ⌘I, ⌘⇧X, ⌘⇧H) and a tiny toolbar shown while focused.
 */
function RichField({
  value,
  onChange,
  placeholder,
}: {
  value: string
  onChange: (html: string) => void
  placeholder: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [focused, setFocused] = useState(false)

  // sync external updates (bulk import); never rewrite under the caret
  useEffect(() => {
    const el = ref.current
    if (el && document.activeElement !== el && el.innerHTML !== value) el.innerHTML = value
  }, [value])

  function emit() {
    const el = ref.current
    if (!el) return
    if (el.innerHTML === '<br>') el.innerHTML = '' // keep :empty placeholder working
    onChange(sanitizeRich(el.innerHTML))
  }

  function exec(command: string, arg?: string) {
    ref.current?.focus()
    document.execCommand(command, false, arg)
    emit()
  }

  function toggleHighlight() {
    const el = ref.current
    if (!el) return
    el.focus()
    // detect whether the selection sits inside an existing highlight
    let node = window.getSelection()?.anchorNode ?? null
    let inMark = false
    while (node && node !== el) {
      if (node instanceof HTMLElement) {
        const bg = node.style?.backgroundColor
        if (node.tagName === 'MARK' || (bg && bg !== 'transparent')) {
          inMark = true
          break
        }
      }
      node = node.parentNode
    }
    document.execCommand('hiliteColor', false, inMark ? 'transparent' : HIGHLIGHT)
    emit()
  }

  function onKeyDown(e: React.KeyboardEvent) {
    const mod = e.metaKey || e.ctrlKey
    if (e.key === 'Enter') {
      e.preventDefault()
      exec('insertLineBreak')
      return
    }
    if (!mod) return
    const key = e.key.toLowerCase()
    if (key === 'b') {
      e.preventDefault()
      exec('bold')
    } else if (key === 'i') {
      e.preventDefault()
      exec('italic')
    } else if (key === 'x' && e.shiftKey) {
      e.preventDefault()
      exec('strikeThrough')
    } else if (key === 'h' && e.shiftKey) {
      e.preventDefault()
      toggleHighlight()
    }
  }

  const tool = (label: React.ReactNode, title: string, run: () => void) => (
    <button
      type="button"
      title={title}
      onMouseDown={(e) => e.preventDefault()} // keep the text selection
      onClick={run}
      className="flex h-6 w-6 items-center justify-center rounded text-xs text-slate-500 hover:bg-slate-200 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-slate-100"
    >
      {label}
    </button>
  )

  return (
    <div className="relative">
      {focused && (
        <div className="absolute -top-8 right-0 flex items-center gap-0.5 rounded-lg border border-slate-200 bg-white p-0.5 shadow-sm dark:border-slate-700 dark:bg-slate-800">
          {tool(<b>B</b>, 'Bold (⌘B)', () => exec('bold'))}
          {tool(<i className="font-serif">I</i>, 'Italic (⌘I)', () => exec('italic'))}
          {tool(<s>S</s>, 'Strikethrough (⌘⇧X)', () => exec('strikeThrough'))}
          {tool(
            <span className="rounded-sm bg-yellow-300 px-0.5 text-slate-800">H</span>,
            'Highlight (⌘⇧H)',
            toggleHighlight,
          )}
        </div>
      )}
      <div
        ref={ref}
        contentEditable
        role="textbox"
        aria-label={placeholder}
        data-placeholder={placeholder}
        onInput={emit}
        onKeyDown={onKeyDown}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        onPaste={(e) => {
          e.preventDefault()
          document.execCommand('insertText', false, e.clipboardData.getData('text/plain'))
        }}
        className="rich-field min-h-9 border-b-2 border-slate-300 py-1.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-600 dark:focus:border-indigo-400"
      />
    </div>
  )
}
