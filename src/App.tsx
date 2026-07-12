import { useState } from 'react'
import { Routes, Route, Link } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from './db'
import { authConfigured, signIn, signOut } from './lib/auth'
import { applyTheme, getInitialTheme, type Theme } from './lib/theme'
import Home from './pages/Home'
import CreateSet from './pages/CreateSet'
import SetDetail from './pages/SetDetail'
import Learn from './pages/Learn'
import TestMode from './pages/TestMode'
import Match from './pages/Match'
import Review from './pages/Review'

export default function App() {
  const [theme, setTheme] = useState<Theme>(getInitialTheme)
  const profile = useLiveQuery(() => db.profile.get('me'), [])
  const [authError, setAuthError] = useState('')

  function toggleTheme() {
    const next: Theme = theme === 'dark' ? 'light' : 'dark'
    applyTheme(next)
    setTheme(next)
  }

  async function onSignIn() {
    setAuthError('')
    try {
      await signIn()
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Sign-in failed.')
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <nav className="mx-auto flex max-w-4xl items-center gap-6 px-4 py-3">
          <Link to="/" className="text-lg font-bold text-indigo-600 dark:text-indigo-400">
            Quizzy
          </Link>
          <Link
            to="/review"
            className="text-sm font-medium text-slate-600 hover:text-indigo-600 dark:text-slate-400 dark:hover:text-indigo-400"
          >
            Review
          </Link>
          <div className="ml-auto flex items-center gap-2">
            <button
              onClick={toggleTheme}
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700"
            >
              {theme === 'dark' ? '☀️' : '🌙'}
            </button>
            {profile ? (
              <button
                onClick={() => void signOut()}
                title={`Signed in as ${profile.email || profile.name} — click to sign out`}
                className="flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700"
              >
                {profile.picture ? (
                  <img src={profile.picture} alt="" className="h-5 w-5 rounded-full" />
                ) : (
                  <span aria-hidden>👤</span>
                )}
                <span className="max-w-32 truncate">{profile.name}</span>
              </button>
            ) : authConfigured() ? (
              <button
                onClick={() => void onSignIn()}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-medium hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700"
              >
                Sign in
              </button>
            ) : null}
            <Link
              to="/create"
              title="Create a new set"
              aria-label="Create a new set"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-lg font-bold text-white hover:bg-indigo-700"
            >
              +
            </Link>
          </div>
        </nav>
        {authError && (
          <p className="mx-auto max-w-4xl px-4 pb-2 text-xs text-amber-700 dark:text-amber-400">
            {authError}
          </p>
        )}
      </header>
      <main className="mx-auto max-w-4xl px-4 py-6">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/create" element={<CreateSet />} />
          <Route path="/set/:id" element={<SetDetail />} />
          <Route path="/set/:id/learn" element={<Learn />} />
          <Route path="/set/:id/test" element={<TestMode />} />
          <Route path="/set/:id/match" element={<Match />} />
          <Route path="/review" element={<Review />} />
        </Routes>
      </main>
    </div>
  )
}
