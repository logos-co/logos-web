import { rehype } from 'rehype'
import { describe, expect, it } from 'vitest'

import type { BlogArticleDetail } from '@repo/media/content'
import { siteMediaHtmlSanitiser } from '../media-html'

const { sanitiseMediaArticle } = siteMediaHtmlSanitiser()

const parser = rehype().data('settings', { fragment: true })
type HtmlNode = ReturnType<typeof parser.parse>['children'][number]
function text(node: HtmlNode | ReturnType<typeof parser.parse>): string {
  if (node.type === 'text') return node.value
  return 'children' in node ? node.children.map(text).join('') : ''
}
function article(bodyHtml: string): BlogArticleDetail {
  return {
    id: 'remediation',
    slug: 'remediation',
    type: 'article',
    title: 'Example',
    summary: '',
    publishedAt: '2026-12-07',
    modifiedAt: null,
    createdAt: null,
    tags: [],
    authors: [],
    coverImage: null,
    readingTime: 1,
    toc: [],
    footnotes: [],
    relatedArticles: [],
    articlesFromSameAuthors: [],
    bodyHtml,
  }
}

describe('media mathematics', () => {
  it('renders inline and display notation with accessible MathML and preserves its source on repeat processing', () => {
    const input = article(
      String.raw`<p>Inline \(\sqrt{N}\) and display \[\sum_{i=1}^{n}i\].</p>`
    )
    const result = sanitiseMediaArticle(input)
    expect(result.bodyHtml).toContain('<math ')
    expect(result.bodyHtml).toContain('<msqrt>')
    expect(result.bodyHtml).toContain('class="katex-display"')
    expect(result.bodyHtml).toContain('encoding="application/x-tex"')
    expect(result.bodyHtml).not.toContain('katex-error')
    expect(sanitiseMediaArticle(result)).toEqual(result)
    expect(input.bodyHtml).not.toContain('<math')
  })

  it('leaves code notation and ordinary currency untouched', () => {
    const input = article(
      String.raw`<pre><code>const formula = "\(x^2\)";</code></pre><p><code>\(x\)</code> costs $5 to $10.</p>`
    )
    const result = sanitiseMediaArticle(input)
    expect(result.bodyHtml).not.toContain('class="katex"')
    expect(text(parser.parse(result.bodyHtml!).children[0]!)).toBe(
      String.raw`const formula = "\(x^2\)";`
    )
    expect(result.bodyHtml).toContain('costs $5 to $10.')
  })

  it('does not trust authored markup or TeX HTML and URL commands', () => {
    const input = article(
      String.raw`<script>alert(1)</script><p>\(\href{javascript:alert(1)}{click}\)</p><span class="katex" onclick="alert(2)"><math><annotation encoding="application/x-tex">\htmlStyle{background:url(javascript:alert(3))}{x}</annotation></math></span>`
    )
    const result = sanitiseMediaArticle(input)
    expect(result.bodyHtml).not.toMatch(
      /<script|onclick=|href="javascript:|style="[^"]*javascript:/
    )
  })

  it('keeps deeply nested and oversized formulas as plain text without failing the build', () => {
    const nested = `${'x^{'.repeat(500)}y${'}'.repeat(500)}`
    const oversized = `${'x + '.repeat(600)}1`
    const input = article(
      String.raw`<p>\(${nested}\) and \(${oversized}\) and \(\sqrt{N}\).</p>`
    )
    const result = sanitiseMediaArticle(input)
    expect(result.bodyHtml).toContain(`\\(${nested}\\)`)
    expect(result.bodyHtml).toContain(`\\(${oversized}\\)`)
    expect(result.bodyHtml).toContain('<msqrt>')
    expect(sanitiseMediaArticle(result)).toEqual(result)
  })
})

describe('media HTML structure', () => {
  it('drops media wrappers that sanitising leaves empty and keeps working videos', () => {
    const result = sanitiseMediaArticle(
      article(
        '<p>Before</p><figure class="media"><div class="media-detail-video-frame"><object data="https://example.com/player"></object></div></figure><iframe src="https://www.youtube.com/embed/xy4uK20lFBQ"></iframe><p>After</p>'
      )
    )
    expect(result.bodyHtml).not.toMatch(/<figure|<object/)
    expect(result.bodyHtml).toContain('xy4uK20lFBQ')
    expect(result.bodyHtml).toContain('<p>Before</p>')
    expect(result.bodyHtml).toContain('<p>After</p>')
    expect(sanitiseMediaArticle(result)).toEqual(result)
  })

  it('keeps tables and their content without nesting scroll wrappers on repeat processing', () => {
    const result = sanitiseMediaArticle(
      article('<table><tbody><tr><td>Value</td></tr></tbody></table>')
    )
    const root = parser.parse(result.bodyHtml!)
    expect(text(root)).toBe('Value')
    expect(root.children[0]).toMatchObject({
      type: 'element',
      tagName: 'div',
      children: [{ tagName: 'table' }],
    })
    expect(sanitiseMediaArticle(result)).toEqual(result)
  })
})
