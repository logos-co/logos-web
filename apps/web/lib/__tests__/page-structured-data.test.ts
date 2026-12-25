import { describe, expect, it } from 'vitest'

import siteConfig from '@/constants/site-config'
import {
  createBookJsonLd,
  createDefinedTermSetJsonLd,
  createFaqPageJsonLd,
  createZineJsonLd,
  splitMarkdownSections,
} from '@/lib/page-structured-data'

const BASE_URL = siteConfig.url.replace(/\/+$/, '')

describe('createFaqPageJsonLd', () => {
  it('pairs each question with its answer', () => {
    expect(
      createFaqPageJsonLd([
        { question: 'Is the testnet incentivised?', answer: 'No.' },
      ])
    ).toEqual({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'Is the testnet incentivised?',
          acceptedAnswer: { '@type': 'Answer', text: 'No.' },
        },
      ],
    })
  })

  it('leaves out a question that has no answer text', () => {
    const { mainEntity } = createFaqPageJsonLd([
      { question: 'Answered?', answer: 'Yes.' },
      { question: 'Empty?', answer: '  ' },
    ]) as { mainEntity: unknown[] }

    expect(mainEntity).toHaveLength(1)
  })
})

describe('splitMarkdownSections', () => {
  const markdown = [
    '# Glossary',
    '',
    'Terms used across the field guide.',
    '',
    '### Artefact',
    '',
    'A built **surface**: a [website](https://logos.co), tool, or hub.',
    '',
    '- One of three contexts',
    '- Along with Comms',
    '',
    '### Circle',
    '',
    'A local group.',
    '',
    '## Appendix',
    '',
    'Not part of Circle.',
  ].join('\n')

  it('reads each heading of the level with its text, as plain text', () => {
    expect(splitMarkdownSections(markdown, 3)).toEqual([
      {
        heading: 'Artefact',
        text: 'A built surface: a website, tool, or hub. One of three contexts Along with Comms',
      },
      { heading: 'Circle', text: 'A local group.' },
    ])
  })

  it('ends a section at a heading of a higher level', () => {
    const [, circle] = splitMarkdownSections(markdown, 3)

    expect(circle?.text).not.toContain('Not part of Circle')
  })

  it('drops a rule that closes the last section', () => {
    expect(
      splitMarkdownSections('### Zones\n\nStay the same.\n\n---\n', 3)
    ).toEqual([{ heading: 'Zones', text: 'Stay the same.' }])
  })

  it('returns nothing when the level is not used', () => {
    expect(splitMarkdownSections('# Only a title\n\nText.', 2)).toEqual([])
  })
})

describe('createDefinedTermSetJsonLd', () => {
  it('lists each term as part of the set', () => {
    const set = createDefinedTermSetJsonLd({
      path: '/field-guide/glossary',
      name: 'Glossary',
      terms: [{ name: 'Circle', description: 'A local group.' }],
    })

    expect(set).toEqual({
      '@context': 'https://schema.org',
      '@type': 'DefinedTermSet',
      '@id': `${BASE_URL}/field-guide/glossary#terms`,
      name: 'Glossary',
      url: `${BASE_URL}/field-guide/glossary`,
      inLanguage: 'en',
      hasDefinedTerm: [
        {
          '@type': 'DefinedTerm',
          name: 'Circle',
          description: 'A local group.',
          inDefinedTermSet: `${BASE_URL}/field-guide/glossary#terms`,
        },
      ],
    })
  })
})

describe('createBookJsonLd', () => {
  it('names the book, its authors and where to read about it', () => {
    expect(
      createBookJsonLd({
        path: '/book',
        name: 'Farewell to Westphalia',
        description: 'A book about crypto sovereignty.',
        authors: ['Jarrad Hope', 'Peter Ludlow'],
      })
    ).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Book',
      name: 'Farewell to Westphalia',
      description: 'A book about crypto sovereignty.',
      url: `${BASE_URL}/book`,
      inLanguage: 'en',
      author: [
        { '@type': 'Person', name: 'Jarrad Hope' },
        { '@type': 'Person', name: 'Peter Ludlow' },
      ],
    })
  })
})

describe('createZineJsonLd', () => {
  it('describes a zine and points at its PDF', () => {
    expect(
      createZineJsonLd({
        path: '/zines/lan-03',
        name: 'Local Area Network - Issue 03',
        description: 'A record of the parallel society.',
        pdfPath: '/zine/lan-issue-03.pdf',
      })
    ).toEqual({
      '@context': 'https://schema.org',
      '@type': 'CreativeWork',
      name: 'Local Area Network - Issue 03',
      description: 'A record of the parallel society.',
      url: `${BASE_URL}/zines/lan-03`,
      genre: 'Zine',
      inLanguage: 'en',
      publisher: {
        '@type': 'Organization',
        '@id': `${BASE_URL}/#organization`,
        name: 'Logos',
        url: BASE_URL,
      },
      encoding: {
        '@type': 'MediaObject',
        contentUrl: `${BASE_URL}/zine/lan-issue-03.pdf`,
        encodingFormat: 'application/pdf',
      },
    })
  })
})
