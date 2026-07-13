import { useMemo } from 'react'
import { sanitizeRich } from '../lib/richtext'

/** Renders a stored term/definition, honoring its whitelisted inline HTML. */
export default function RichText({ text, className }: { text: string; className?: string }) {
  const html = useMemo(() => {
    // fast path: plain strings (the common case) need no parsing
    if (!text.includes('<')) return null
    return sanitizeRich(text)
  }, [text])
  if (html === null) return <span className={className}>{text}</span>
  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />
}
