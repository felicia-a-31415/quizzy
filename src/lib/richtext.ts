/**
 * Card terms/definitions are stored as plain strings that may contain a small
 * whitelist of inline HTML written by the Create-set editor: <b>, <i>, <s>,
 * <mark> and <br>. `sanitizeRich` reduces arbitrary contenteditable output to
 * that whitelist; `stripRich` flattens it back to plain text for comparisons
 * and answer grading (no DOM needed, so it is safe in node tests).
 */

const ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&nbsp;': ' ',
}

/** Flatten stored rich text to plain text. <br> becomes a space. */
export function stripRich(s: string): string {
  if (!s.includes('<') && !s.includes('&')) return s
  return s
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (m) => ENTITIES[m])
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

/** Map an element (including execCommand's styled spans) to a whitelist tag. */
function canonicalTag(el: HTMLElement): 'b' | 'i' | 's' | 'mark' | 'br' | null {
  switch (el.tagName) {
    case 'B':
    case 'STRONG':
      return 'b'
    case 'I':
    case 'EM':
      return 'i'
    case 'S':
    case 'STRIKE':
    case 'DEL':
      return 's'
    case 'MARK':
      return 'mark'
    case 'BR':
      return 'br'
    case 'SPAN':
    case 'FONT': {
      const st = el.style
      const bg = st.backgroundColor
      if (bg && bg !== 'transparent') return 'mark'
      if ((st.textDecorationLine || st.textDecoration).includes('line-through')) return 's'
      if (st.fontWeight === 'bold' || Number(st.fontWeight) >= 600) return 'b'
      if (st.fontStyle === 'italic') return 'i'
      return null
    }
    default:
      return null
  }
}

const BLOCK_TAGS = new Set(['DIV', 'P', 'LI'])

function sanitizeNode(node: Node, out: string[]): void {
  if (node.nodeType === Node.TEXT_NODE) {
    out.push(escapeHtml(node.nodeValue ?? ''))
    return
  }
  if (node.nodeType !== Node.ELEMENT_NODE) return
  const el = node as HTMLElement
  const tag = canonicalTag(el)
  if (tag === 'br') {
    out.push('<br>')
    return
  }
  if (tag) out.push(`<${tag}>`)
  el.childNodes.forEach((child) => sanitizeNode(child, out))
  if (tag) out.push(`</${tag}>`)
  // block wrappers (contenteditable line divs, pasted <p>s) become line breaks
  if (!tag && BLOCK_TAGS.has(el.tagName)) out.push('<br>')
}

/**
 * Reduce arbitrary HTML to whitelisted inline formatting. Returns plain text
 * (entities decoded) when no formatting survives, so unformatted cards stay
 * byte-identical to what the user typed. Browser only.
 */
export function sanitizeRich(html: string): string {
  const host = document.createElement('div')
  host.innerHTML = html
  const out: string[] = []
  host.childNodes.forEach((child) => sanitizeNode(child, out))
  const result = out.join('').replace(/(<br>)+$/, '')
  if (!result.includes('<')) return stripRich(result)
  return result
}
