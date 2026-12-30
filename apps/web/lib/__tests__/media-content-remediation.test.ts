import { rehype } from 'rehype'
import { describe, expect, it } from 'vitest'

import type { BlogArticleDetail } from '@repo/media/content'
import { siteMediaHtmlSanitiser } from '../media-html'

const { sanitiseMediaArticle } = siteMediaHtmlSanitiser([
  'rln-v2-stateless-light-clients',
])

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

describe('media content repairs', () => {
  it('replaces retired Discord invites in CMS links and summaries', () => {
    const current = 'https://discord.gg/z4nHdb858t'
    const old = 'https://discord.com/invite/logosnetwork'
    const alternate = 'http://discord.gg/logosnetwork'
    const other = 'https://discord.gg/logosnetwork-other'
    const result = sanitiseMediaArticle({
      ...article(
        `<a href="${old}?ref=press">Discord</a><a href="${alternate}">${alternate}</a><a href="${other}">Another server</a>`
      ),
      summary: `Join at ${old}.`,
      summaryHtml: `<p>Join at ${alternate}.</p>`,
    })

    expect(result.bodyHtml?.split(`href="${current}"`)).toHaveLength(3)
    expect(result.bodyHtml).toContain(`>${current}</a>`)
    expect(result.bodyHtml).toContain(`href="${other}"`)
    expect(result.summary).toBe(`Join at ${current}.`)
    expect(result.summaryHtml).toBe(`<p>Join at ${current}.</p>`)
    expect(sanitiseMediaArticle(result)).toEqual(result)
  })

  it('removes unavailable players and their empty wrappers while preserving neighbouring copy and working videos', () => {
    const result = sanitiseMediaArticle(
      article(
        '<p>Before</p><figure class="media"><div class="media-detail-video-frame"><div class="media-detail-video-aspect"><iframe src="https://www.youtube.com/embed/BUYzSmIPvnk"></iframe></div></div></figure><iframe src="https://www.youtube-nocookie.com/embed/PtzjQNtDfWQ"></iframe><iframe src="https://www.youtube.com/embed/xy4uK20lFBQ"></iframe><p>After</p>'
      )
    )
    expect(result.bodyHtml).not.toMatch(/BUYzSmIPvnk|PtzjQNtDfWQ|<figure/)
    expect(result.bodyHtml).toContain('xy4uK20lFBQ')
    expect(result.bodyHtml).toContain('<p>Before</p>')
    expect(result.bodyHtml).toContain('<p>After</p>')
    expect(sanitiseMediaArticle(result)).toEqual(result)
  })

  it('routes migrated Waku links locally and retains unavailable references as readable text', () => {
    const result = sanitiseMediaArticle(
      article(
        '<p><a href="https://blog.waku.org/2024-07-10-rln-v2-stateless-light-clients/?a=1#example">Rate limiting</a> and <a href="https://blog.waku.org/no-longer-available/">historical update</a>.</p>'
      )
    )
    expect(result.bodyHtml).toContain(
      'href="/media/article/rln-v2-stateless-light-clients?a=1#example"'
    )
    expect(result.bodyHtml).not.toMatch(/blog\.waku\.org|target=/)
    expect(result.bodyHtml).toContain('historical update')
  })

  it('uses the same documents at working publisher URLs and retains page fragments', () => {
    const result = sanitiseMediaArticle(
      article(
        '<a href="https://moodle.epfl.ch/pluginfile.php/2327928/mod_resource/content/2/Kademlia.pdf#page=4">XOR distance</a><a href="https://thedocs.worldbank.org/en/doc/691801464199875908-0050022016/original/Chapter5Evidenceontheimpactofpoliticalengagement.pdf">World Bank</a>'
      )
    )
    expect(result.bodyHtml).toContain('maymounkov-kademlia-lncs.pdf#page=4')
    expect(result.bodyHtml).toContain('https://documents1.worldbank.org/')
    expect(result.bodyHtml).not.toMatch(
      /moodle\.epfl\.ch|thedocs\.worldbank\.org/
    )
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
