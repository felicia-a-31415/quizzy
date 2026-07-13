import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { sample, shuffle } from '../lib/shuffle'
import RichText from '../components/RichText'
import type { Card } from '../types'

type Tile = { key: string; cardId: string; side: 'term' | 'definition'; text: string }
type Phase = 'idle' | 'playing' | 'done'

const PAIRS = 6 // 12 tiles

function buildTiles(cards: Card[]): Tile[] {
  const chosen = sample(cards, Math.min(PAIRS, cards.length))
  const tiles = chosen.flatMap((c): Tile[] => [
    { key: `${c.id}:t`, cardId: c.id, side: 'term', text: c.term },
    { key: `${c.id}:d`, cardId: c.id, side: 'definition', text: c.definition },
  ])
  return shuffle(tiles)
}

export default function Match() {
  const { id = '' } = useParams()
  const set = useLiveQuery(() => db.sets.get(id), [id])
  const cards = useLiveQuery(() => db.cards.where('setId').equals(id).toArray(), [id])
  const best = useLiveQuery(() => db.matchScores.get(id), [id])

  const [phase, setPhase] = useState<Phase>('idle')
  const [tiles, setTiles] = useState<Tile[]>([])
  const [selected, setSelected] = useState<string | null>(null)
  const [matched, setMatched] = useState<Set<string>>(new Set())
  const [wrongPair, setWrongPair] = useState<Set<string>>(new Set())
  const [elapsedMs, setElapsedMs] = useState(0)
  const [finalMs, setFinalMs] = useState(0)
  const [isNewBest, setIsNewBest] = useState(false)
  const startRef = useRef(0)

  useEffect(() => {
    if (phase !== 'playing') return
    const t = setInterval(() => setElapsedMs(Date.now() - startRef.current), 100)
    return () => clearInterval(t)
  }, [phase])

  if (set === undefined || cards === undefined) return null
  if (!set) return <p className="text-slate-500 dark:text-slate-400">Set not found.</p>

  function start() {
    if (!cards) return
    setTiles(buildTiles(cards))
    setMatched(new Set())
    setSelected(null)
    setWrongPair(new Set())
    setElapsedMs(0)
    setIsNewBest(false)
    startRef.current = Date.now()
    setPhase('playing')
  }

  async function finish() {
    const ms = Date.now() - startRef.current
    // resolve the IndexedDB write fully before rendering the done screen so
    // the best-time badge is never a frame behind the phase change
    const prev = await db.matchScores.get(id)
    const isBest = !prev || ms < prev.bestMs
    if (isBest) await db.matchScores.put({ setId: id, bestMs: ms })
    setFinalMs(ms)
    setIsNewBest(isBest)
    setPhase('done')
  }

  function onTile(tile: Tile) {
    if (matched.has(tile.key) || wrongPair.size > 0) return
    if (selected === null) {
      setSelected(tile.key)
      return
    }
    if (selected === tile.key) {
      setSelected(null)
      return
    }
    const sel = tiles.find((t) => t.key === selected)!
    if (sel.cardId === tile.cardId && sel.side !== tile.side) {
      const next = new Set(matched).add(sel.key).add(tile.key)
      setMatched(next)
      setSelected(null)
      if (next.size === tiles.length) void finish()
    } else {
      const pair = new Set([sel.key, tile.key])
      setWrongPair(pair)
      setSelected(null)
      setTimeout(() => setWrongPair(new Set()), 400)
    }
  }

  const fmt = (ms: number) => `${(ms / 1000).toFixed(1)}s`

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <h1 className="text-2xl font-bold">Match — {set.title}</h1>
        <Link to={`/set/${id}`} className="text-sm font-medium text-indigo-600">
          ← back to set
        </Link>
      </div>

      {cards.length < 2 ? (
        <p className="text-slate-500 dark:text-slate-400">Need at least 2 cards to play Match.</p>
      ) : phase === 'idle' ? (
        <div className="space-y-3">
          <p className="text-slate-600 dark:text-slate-400">
            Pair each term with its definition as fast as you can.
            {best && (
              <>
                {' '}
                Best time: <strong>{fmt(best.bestMs)}</strong>
              </>
            )}
          </p>
          <button onClick={start} className="rounded-lg bg-indigo-600 px-5 py-2.5 font-semibold text-white hover:bg-indigo-700">
            Start
          </button>
        </div>
      ) : phase === 'done' ? (
        <div className="space-y-3">
          <p className="text-xl">
            Finished in <strong>{fmt(finalMs)}</strong>
            {isNewBest && <span className="ml-2 font-semibold text-emerald-600 dark:text-emerald-400">🎉 New best!</span>}
          </p>
          {best && !isNewBest && <p className="text-slate-500 dark:text-slate-400">Best: {fmt(best.bestMs)}</p>}
          <button onClick={start} className="rounded-lg bg-indigo-600 px-5 py-2.5 font-semibold text-white hover:bg-indigo-700">
            Play again
          </button>
        </div>
      ) : (
        <>
          <div className="flex items-center gap-4 text-sm text-slate-600 dark:text-slate-400">
            <span className="font-medium tabular-nums">{fmt(elapsedMs)}</span>
            {best && <span>best {fmt(best.bestMs)}</span>}
            <span className="ml-auto">
              {matched.size / 2} / {tiles.length / 2} pairs
            </span>
          </div>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {tiles.map((tile) => {
              const isMatched = matched.has(tile.key)
              const isSelected = selected === tile.key
              const isWrong = wrongPair.has(tile.key)
              return (
                <button
                  key={tile.key}
                  onClick={() => onTile(tile)}
                  disabled={isMatched}
                  className={`min-h-24 rounded-xl border p-3 text-sm font-medium transition-all ${
                    isMatched
                      ? 'scale-95 border-transparent bg-transparent text-transparent'
                      : isWrong
                        ? 'border-red-400 dark:border-red-600 bg-red-50 dark:bg-red-950 text-red-700 dark:text-red-300'
                        : isSelected
                          ? 'border-indigo-500 dark:border-indigo-400 bg-indigo-50 dark:bg-indigo-950 ring-2 ring-indigo-300 dark:ring-indigo-700'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm hover:border-indigo-300 dark:hover:border-indigo-600'
                  }`}
                >
                  {/* hide via invisible so a <mark> background can't leak through the matched state */}
                  <RichText text={tile.text} className={isMatched ? 'invisible' : undefined} />
                </button>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
