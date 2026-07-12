import { Routes, Route, Link } from 'react-router-dom'
import Home from './pages/Home'
import SetDetail from './pages/SetDetail'
import Learn from './pages/Learn'
import TestMode from './pages/TestMode'
import Match from './pages/Match'
import Review from './pages/Review'

export default function App() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <nav className="mx-auto flex max-w-4xl items-center gap-6 px-4 py-3">
          <Link to="/" className="text-lg font-bold text-indigo-600">
            Quizzy
          </Link>
          <Link to="/review" className="text-sm font-medium text-slate-600 hover:text-indigo-600">
            Review
          </Link>
        </nav>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-6">
        <Routes>
          <Route path="/" element={<Home />} />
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
