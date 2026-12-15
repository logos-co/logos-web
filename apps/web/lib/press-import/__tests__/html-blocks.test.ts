import { describe, expect, it } from 'vitest'

import {
  blockBoundaryInsensitiveHtml,
  splitTopLevelBlocks,
  toHtmlFile,
} from '../html-blocks'

describe('splitTopLevelBlocks', () => {
  it('puts adjacent top-level blocks on their own lines', () => {
    expect(splitTopLevelBlocks('<p>a</p><h2>b</h2><ul><li>c</li></ul>')).toBe(
      '<p>a</p>\n<h2>b</h2>\n<ul><li>c</li></ul>'
    )
  })

  it('never touches code, nested blocks or inline siblings', () => {
    const html =
      '<pre><code>a</code></pre><blockquote><p>x</p><p>y</p></blockquote><a href="/l">l</a><img src="/i.png"><p>z</p>'
    expect(splitTopLevelBlocks(html)).toBe(
      '<pre><code>a</code></pre>\n<blockquote><p>x</p><p>y</p></blockquote><a href="/l">l</a><img src="/i.png"><p>z</p>'
    )
  })

  it('keeps existing whitespace and only inserts newlines', () => {
    const html = '<p>a</p> <p>b</p><p>c</p>'
    const split = splitTopLevelBlocks(html)
    expect(split).toBe('<p>a</p> <p>b</p>\n<p>c</p>')
    expect(split.replace(/\n/g, '')).toBe(html)
  })

  it('renders the same markup once inter-block whitespace is ignored', () => {
    const html =
      '<figure class="image"><img src="/a.png"><figcaption>c</figcaption></figure><table><tbody><tr><td>1</td></tr></tbody></table><p>&nbsp;</p>'
    expect(blockBoundaryInsensitiveHtml(splitTopLevelBlocks(html))).toBe(
      blockBoundaryInsensitiveHtml(html)
    )
  })

  it('ends the file with one newline', () => {
    expect(toHtmlFile('<p>a</p><p>b</p>')).toBe('<p>a</p>\n<p>b</p>\n')
    expect(toHtmlFile('<p>a</p>\n')).toBe('<p>a</p>\n')
  })
})
