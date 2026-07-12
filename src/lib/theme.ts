export type Theme = 'dark' | 'light'

const KEY = 'quizzy-theme'

/** Dark is the default on first load, deliberately overriding system preference. */
export function getInitialTheme(): Theme {
  const stored = localStorage.getItem(KEY)
  return stored === 'light' ? 'light' : 'dark'
}

export function applyTheme(theme: Theme): void {
  document.documentElement.classList.toggle('dark', theme === 'dark')
  localStorage.setItem(KEY, theme)
}
