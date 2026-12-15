import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import { basename, join } from 'node:path'
import { describe, it } from 'node:test'

import {
  collectHtmlImageSources,
  htmlToLexical,
  type PressUploadRef,
} from '../html-to-lexical'
import {
  isSourceCurrent,
  mediaFromUploads,
  richTextToHtml,
  seedRichText,
} from '../html-sources'
import { textNode, type LexicalValue } from '../lexical-nodes'
import { lexicalToHtml } from '../lexical-to-html'

const fixtures = join(import.meta.dirname, 'fixtures')
const realBodies = readdirSync(fixtures).map((file) => ({
  slug: basename(file, '.html'),
  html: readFileSync(join(fixtures, file), 'utf8'),
}))

const uploadsFor = (html: string) =>
  new Map<string, PressUploadRef>(
    collectHtmlImageSources(html).map((src, index) => [
      src,
      {
        id: index + 1,
        publicPath: `/cms/uploads/${basename(src)}`,
        alt: 'Library alt',
        width: 1200,
        height: 630,
      },
    ])
  )

const editFirstText = (value: LexicalValue): LexicalValue => {
  const copy = structuredClone(value)
  const visit = (node: LexicalValue['root']): boolean => {
    if (node.type === 'text') {
      Object.assign(node, textNode(`${String(node.text)} edited`))
      return true
    }
    return (node.children ?? []).some(visit)
  }
  visit(copy.root)
  return copy
}

const canonical = [
  '<h2>Overview</h2>',
  '<p>Plain <strong>bold</strong> <i>italic</i> <u>under</u> <code>x</code>' +
    '<a href="https://logos.co" target="_blank" rel="noopener noreferrer">link</a>' +
    '<sup class="footnote" data-id="n1" data-index="1" data-content="See &lt;a href=&quot;https://logos.co&quot;&gt;Logos&lt;/a&gt;.">[1]</sup></p>',
  '<figure class="image"><img style="aspect-ratio:1200/630;" src="/cms/uploads/diagram.webp" alt="A diagram" width="1200" height="630"></figure>',
  '<figure class="table"><table><thead><tr><th>Layer</th><th>Role</th></tr></thead><tbody><tr><td>Network</td><td><strong>Transport</strong></td></tr></tbody></table></figure>',
  '<ul><li>One<ul><li>Nested</li></ul></li><li>Two</li></ul>',
  '<ol start="3"><li>Third</li></ol>',
  '<blockquote><p>Quoted</p></blockquote>',
  '<pre><code class="language-js">const a = 1 &lt; 2</code></pre>',
  '<figure class="media"><oembed url="https://www.youtube.com/watch?v=yxdZWtd3epE"></oembed></figure>',
  '<hr>',
  '<section class="footnotes-container"><div class="footnote-editor" data-id="n1" data-index="1" data-content="See &lt;a href=&quot;https://logos.co&quot;&gt;Logos&lt;/a&gt;.">See <a href="https://logos.co">Logos</a>.</div></section>',
].join('\n')

const canonicalUploads = new Map<string, PressUploadRef>([
  [
    '/cms/uploads/diagram.webp',
    {
      id: 7,
      publicPath: '/cms/uploads/diagram.webp',
      alt: 'Library alt',
      width: 1200,
      height: 630,
    },
  ],
])

describe('press HTML and Lexical', () => {
  it('round-trips the canonical editor markup byte for byte', () => {
    const { value, unsupported } = htmlToLexical(canonical, canonicalUploads)
    assert.deepEqual(unsupported, [])
    assert.equal(
      lexicalToHtml(value, mediaFromUploads(canonicalUploads)),
      canonical
    )
  })

  for (const { slug, html } of realBodies) {
    it(`keeps ${slug} byte-identical until it is edited`, () => {
      const uploads = uploadsFor(html)
      const media = mediaFromUploads(uploads)
      const { value, source } = seedRichText(html, uploads)
      assert.equal(richTextToHtml(value, source, media), html)

      const reseeded = structuredClone(value)
      assert.equal(isSourceCurrent(reseeded, source, media), true)

      const edited = editFirstText(value)
      const rewritten = richTextToHtml(edited, source, media)
      assert.notEqual(rewritten, html)
      assert.match(rewritten, / edited/)
    })

    it(`renders ${slug} to stable editor markup`, () => {
      const uploads = uploadsFor(html)
      const media = mediaFromUploads(uploads)
      const first = lexicalToHtml(htmlToLexical(html, uploads).value, media)
      const rendered = new Map<string, PressUploadRef>(
        [...uploads.values()].map((upload) => [upload.publicPath, upload])
      )
      const again = htmlToLexical(first, rendered)
      assert.deepEqual(again.unsupported, [])
      assert.equal(lexicalToHtml(again.value, media), first)
    })
  }

  it('flags markup the editor cannot represent', () => {
    const flagged = (slug: string) => {
      const body = realBodies.find((entry) => entry.slug === slug)!
      return htmlToLexical(body.html, uploadsFor(body.html)).unsupported
    }
    assert.ok(
      flagged('wealth-concentration-in-pos-and-stake-relativisation').includes(
        '<colgroup> in a table'
      )
    )
    assert.ok(
      flagged('measuring-codex-performance-for-content-delivery').includes(
        '<figcaption>'
      )
    )
    assert.deepEqual(
      htmlToLexical('<p>a</p><details><summary>s</summary>b</details>')
        .unsupported,
      ['<details>', '<summary>']
    )
    assert.deepEqual(
      htmlToLexical('<iframe src="https://example.com"></iframe>').unsupported,
      ['<iframe>']
    )
    assert.deepEqual(
      htmlToLexical(
        '<figure class="image"><img src="https://x/y.png"></figure>'
      ).unsupported,
      ['image outside the media library']
    )
  })

  it('trims link hrefs and keeps the text of invalid links', () => {
    const trimmed = htmlToLexical('<p><a href="https://logos.co/a ">a</a></p>')
    assert.deepEqual(trimmed.unsupported, [])
    assert.equal(
      lexicalToHtml(trimmed.value, new Map()),
      '<p><a href="https://logos.co/a">a</a></p>'
    )
    for (const href of ['https://logos.co/a b', 'https://https://logos.co']) {
      const invalid = htmlToLexical(`<p><a href="${href}">a</a></p>`)
      assert.deepEqual(invalid.unsupported, ['<a> with an invalid href'])
      assert.equal(lexicalToHtml(invalid.value, new Map()), '<p>a</p>')
    }
  })

  it('keeps generated heading ids and flags custom ones', () => {
    assert.deepEqual(
      htmlToLexical('<h2 id="the-plan">The plan</h2>').unsupported,
      []
    )
    assert.deepEqual(
      htmlToLexical('<h2 id="custom">The plan</h2>').unsupported,
      ['<h2 id>']
    )
  })
})
