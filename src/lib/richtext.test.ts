import { describe, expect, it } from 'vitest'
import { stripRich } from './richtext'

describe('stripRich', () => {
  it('passes plain text through untouched', () => {
    expect(stripRich('hola : hello')).toBe('hola : hello')
  })

  it('removes whitelist formatting tags', () => {
    expect(stripRich('<b>bold</b> and <i>italic</i> and <s>gone</s> and <mark>hot</mark>')).toBe(
      'bold and italic and gone and hot',
    )
  })

  it('turns <br> into a space', () => {
    expect(stripRich('line one<br>line two')).toBe('line one line two')
  })

  it('decodes basic entities', () => {
    expect(stripRich('salt &amp; pepper &lt;3&nbsp;&gt;')).toBe('salt & pepper <3 >')
  })

  it('leaves bare comparison text alone', () => {
    expect(stripRich('x < y')).toBe('x < y')
  })
})
