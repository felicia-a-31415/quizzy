import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { applyAnswer } from '../lib/leitner'
import {
  emptyAnswers,
  generateTest,
  gradeTest,
  type Answers,
  type GradedItem,
  type Question,
  type QuestionType,
} from '../lib/quiz'
import { stripRich } from '../lib/richtext'
import RichText from '../components/RichText'

const ALL_TYPES: Array<{ id: QuestionType; label: string }> = [
  { id: 'written', label: 'Written' },
  { id: 'mc', label: 'Multiple choice' },
  { id: 'tf', label: 'True / false' },
  { id: 'matching', label: 'Matching' },
]

export default function TestMode() {
  const { id = '' } = useParams()
  const set = useLiveQuery(() => db.sets.get(id), [id])
  const cards = useLiveQuery(() => db.cards.where('setId').equals(id).toArray(), [id])

  const [count, setCount] = useState(10)
  const [types, setTypes] = useState<QuestionType[]>(['written', 'mc', 'tf', 'matching'])
  const [questions, setQuestions] = useState<Question[] | null>(null)
  const [answers, setAnswers] = useState<Answers>(emptyAnswers())
  const [results, setResults] = useState<GradedItem[] | null>(null)

  if (set === undefined || cards === undefined) return null
  if (!set) return <p className="text-slate-500 dark:text-slate-400">Set not found.</p>

  function start() {
    if (!cards) return
    setQuestions(generateTest(cards, { count, types }))
    setAnswers(emptyAnswers())
    setResults(null)
  }

  async function submit() {
    if (!questions || !cards) return
    const graded = gradeTest(questions, answers)
    setResults(graded)
    // persist Leitner state from test results
    const now = Date.now()
    await db.transaction('rw', db.cards, async () => {
      for (const item of graded) {
        const card = cards.find((c) => c.id === item.cardId)
        if (card) await db.cards.update(card.id, applyAnswer(card, item.correct, now))
      }
    })
  }

  const score = results ? results.filter((r) => r.correct).length : 0

  return (
    <div className="space-y-5">
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-bold">Test — {set.title}</h1>
        <Link to={`/set/${id}`} className="text-sm font-medium text-indigo-600">
          ← back to set
        </Link>
      </div>

      {cards.length === 0 ? (
        <p className="text-slate-500 dark:text-slate-400">Add some cards first.</p>
      ) : questions === null ? (
        <div className="max-w-md space-y-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          <label className="block text-sm font-medium">
            Questions:{' '}
            <input
              type="number"
              min={1}
              max={cards.length}
              value={count}
              onChange={(e) => setCount(Math.max(1, Number(e.target.value) || 1))}
              className="ml-2 w-20 rounded border border-slate-300 dark:border-slate-700 px-2 py-1"
            />
            <span className="ml-2 text-xs text-slate-400">(max {cards.length})</span>
          </label>
          <fieldset className="space-y-1 text-sm">
            <legend className="font-medium">Question types</legend>
            {ALL_TYPES.map((t) => (
              <label key={t.id} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={types.includes(t.id)}
                  onChange={(e) =>
                    setTypes((prev) => (e.target.checked ? [...prev, t.id] : prev.filter((x) => x !== t.id)))
                  }
                />
                {t.label}
              </label>
            ))}
          </fieldset>
          <button
            onClick={start}
            disabled={types.length === 0}
            className="rounded-lg bg-indigo-600 px-5 py-2.5 font-semibold text-white hover:bg-indigo-700 disabled:opacity-40"
          >
            Generate test
          </button>
        </div>
      ) : results ? (
        <div className="space-y-4">
          <p className="text-xl">
            Score: <strong>{score} / {results.length}</strong> ({Math.round((score / results.length) * 100)}%)
          </p>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            {results.map((r, i) => (
              <li key={i} className="flex items-start gap-3 p-3 text-sm">
                <span className={r.correct ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}>{r.correct ? '✓' : '✗'}</span>
                <div>
                  <p className="font-medium"><RichText text={r.label} /></p>
                  {!r.correct && (
                    <p className="text-slate-500 dark:text-slate-400">
                      you said <em>{r.given ? <RichText text={r.given} /> : '(blank)'}</em> — correct:{' '}
                      <strong><RichText text={r.expected} /></strong>
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
          <button onClick={start} className="rounded-lg bg-indigo-600 px-5 py-2.5 font-semibold text-white hover:bg-indigo-700">
            New test
          </button>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            void submit()
          }}
          className="space-y-4"
        >
          {questions.map((q, qi) => (
            <div key={qi} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
              {q.kind === 'written' && (
                <>
                  <p className="mb-2 font-medium">
                    {qi + 1}. Write the definition: <strong><RichText text={q.prompt} /></strong>
                  </p>
                  <input
                    value={answers.written[q.cardId] ?? ''}
                    onChange={(e) =>
                      setAnswers((a) => ({ ...a, written: { ...a.written, [q.cardId]: e.target.value } }))
                    }
                    className="w-full rounded border border-slate-300 dark:border-slate-700 px-3 py-2 text-sm"
                    placeholder="Type your answer…"
                  />
                </>
              )}
              {q.kind === 'mc' && (
                <>
                  <p className="mb-2 font-medium">
                    {qi + 1}. <strong><RichText text={q.prompt} /></strong> means:
                  </p>
                  <div className="space-y-1">
                    {q.options.map((opt) => (
                      <label key={opt} className="flex items-center gap-2 text-sm">
                        <input
                          type="radio"
                          name={`mc-${q.cardId}`}
                          checked={answers.mc[q.cardId] === opt}
                          onChange={() => setAnswers((a) => ({ ...a, mc: { ...a.mc, [q.cardId]: opt } }))}
                        />
                        <RichText text={opt} />
                      </label>
                    ))}
                  </div>
                </>
              )}
              {q.kind === 'tf' && (
                <>
                  <p className="mb-2 font-medium">
                    {qi + 1}. <strong><RichText text={q.prompt} /></strong> = <em><RichText text={q.shown} /></em>
                  </p>
                  <div className="flex gap-4 text-sm">
                    {[true, false].map((v) => (
                      <label key={String(v)} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name={`tf-${q.cardId}`}
                          checked={answers.tf[q.cardId] === v}
                          onChange={() => setAnswers((a) => ({ ...a, tf: { ...a.tf, [q.cardId]: v } }))}
                        />
                        {v ? 'True' : 'False'}
                      </label>
                    ))}
                  </div>
                </>
              )}
              {q.kind === 'matching' && (
                <>
                  <p className="mb-2 font-medium">{qi + 1}. Match each term to its definition:</p>
                  <div className="space-y-2">
                    {q.pairs.map((p) => (
                      <div key={p.cardId} className="flex items-center gap-3 text-sm">
                        <span className="w-40 font-medium"><RichText text={p.term} /></span>
                        <select
                          value={answers.matching[p.cardId] ?? ''}
                          onChange={(e) =>
                            setAnswers((a) => ({ ...a, matching: { ...a.matching, [p.cardId]: e.target.value } }))
                          }
                          className="flex-1 rounded border border-slate-300 dark:border-slate-700 px-2 py-1.5"
                        >
                          <option value="">— choose —</option>
                          {q.scrambledDefinitions.map((d) => (
                            <option key={d} value={d}>
                              {stripRich(d)}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          ))}
          <button className="rounded-lg bg-indigo-600 px-5 py-2.5 font-semibold text-white hover:bg-indigo-700">
            Submit test
          </button>
        </form>
      )}
    </div>
  )
}
