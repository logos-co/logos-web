import { describe, expect, test } from 'vitest'

import {
  firstHtmlParagraph,
  firstMarkdownParagraph,
  firstText,
} from '../text-excerpt'

describe('firstMarkdownParagraph', () => {
  test('skips the heading and the byline to reach the first prose', () => {
    const markdown = [
      '# Cultural Lanes',
      '',
      '*Foundations · 08*',
      '',
      'This is how Logos stays a culture, not a process:',
      '',
      '- **Beliefs:** what we hold to be true.',
    ].join('\n')

    expect(firstMarkdownParagraph(markdown)).toBe(
      'This is how Logos stays a culture, not a process:'
    )
  })

  test('reads links, emphasis and code as plain text', () => {
    const markdown =
      '# Eight Truths\n\nDistinct from the [Four Checks](/field-guide/four-checks), which\ngovern **daily** work with `{{ }}` placeholders.'

    expect(firstMarkdownParagraph(markdown)).toBe(
      'Distinct from the Four Checks, which govern daily work with {{ }} placeholders.'
    )
  })

  test('skips front matter and rules, and keeps underscores inside names', () => {
    const markdown =
      '---\ntitle: x\n---\n\n***\n\n1) first\n\nUse _the_ `snake_case` name.'

    expect(firstMarkdownParagraph(markdown)).toBe('Use the snake_case name.')
  })

  test('returns null when the document has no prose', () => {
    expect(firstMarkdownParagraph('# Title\n\n- one\n- two')).toBeNull()
  })
})

describe('firstHtmlParagraph', () => {
  test('returns the text of the first paragraph that has any', () => {
    const html =
      '<h2>Intro</h2><p> </p><p>Proof of stake &amp; <em>anonymity</em>.</p><p>Second.</p>'

    expect(firstHtmlParagraph(html)).toBe('Proof of stake & anonymity.')
  })

  test('skips a paragraph that holds only a non-breaking space', () => {
    const html =
      '<p>&nbsp;</p><p>&#160;<br></p><p>Surveillance begins here.</p>'

    expect(firstHtmlParagraph(html)).toBe('Surveillance begins here.')
    expect(firstHtmlParagraph('<p>&nbsp;</p>')).toBeNull()
  })

  test('returns null without a paragraph', () => {
    expect(firstHtmlParagraph('<h2>Intro</h2>')).toBeNull()
    expect(firstHtmlParagraph(undefined)).toBeNull()
  })
})

describe('firstText', () => {
  test('passes over missing and whitespace-only candidates', () => {
    expect(
      firstText('', undefined, ' \u00A0 ', null, ' Subtitle ', 'Body')
    ).toBe('Subtitle')
  })

  test('returns null when no candidate has text', () => {
    expect(firstText('', '\u00A0', null)).toBeNull()
    expect(firstText()).toBeNull()
  })
})
