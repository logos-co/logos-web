import siteConfig from '@/constants/site-config'
import { absoluteUrl } from '@/lib/metadata'
import type { JsonLdObject } from '@/lib/structured-data'

const SCHEMA_CONTEXT = 'https://schema.org'

export interface FaqEntry {
  question: string
  /** Plain text of the whole answer. */
  answer: string
}

/**
 * schema.org FAQPage for questions and answers the page shows. Answer engines
 * quote these directly, so only pairs that are on the page belong here.
 */
export function createFaqPageJsonLd(
  entries: ReadonlyArray<FaqEntry>
): JsonLdObject {
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'FAQPage',
    mainEntity: entries
      .filter((entry) => entry.answer.trim() !== '')
      .map((entry) => ({
        '@type': 'Question',
        name: entry.question,
        acceptedAnswer: { '@type': 'Answer', text: entry.answer.trim() },
      })),
  }
}

export interface MarkdownSection {
  heading: string
  /** The section's body as plain text. */
  text: string
}

interface SectionScan {
  sections: ReadonlyArray<{ heading: string; lines: ReadonlyArray<string> }>
  /** False between a higher-level heading and the next heading of the level. */
  isInsideSection: boolean
}

const HEADING = /^(#{1,6})\s+(.+?)\s*#*$/
/** A thematic break: `---`, `***` or `___`, alone on its line. */
const RULE = /^\s*([-*_])(?:\s*\1){2,}\s*$/

const plainMarkdown = (lines: ReadonlyArray<string>): string =>
  lines
    .filter((line) => !RULE.test(line))
    .map((line) => line.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, ''))
    .join(' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*`]/g, '')
    .replace(/\s+/g, ' ')
    .trim()

/**
 * Splits a Markdown document into the sections under headings of one level.
 * A section ends at the next heading of that level or a higher one.
 */
export function splitMarkdownSections(
  markdown: string,
  level: number
): MarkdownSection[] {
  const { sections } = markdown.split('\n').reduce<SectionScan>(
    (scan, line) => {
      const match = HEADING.exec(line)
      const headingLevel = match?.[1]?.length

      if (match && headingLevel === level) {
        const opened = { heading: plainMarkdown([match[2] ?? '']), lines: [] }
        return { sections: [...scan.sections, opened], isInsideSection: true }
      }
      if (headingLevel !== undefined && headingLevel < level) {
        return { ...scan, isInsideSection: false }
      }
      const current = scan.sections.at(-1)
      if (!scan.isInsideSection || !current) return scan

      return {
        ...scan,
        sections: [
          ...scan.sections.slice(0, -1),
          { ...current, lines: [...current.lines, line] },
        ],
      }
    },
    { sections: [], isInsideSection: false }
  )

  return sections.map(({ heading, lines }) => ({
    heading,
    text: plainMarkdown(lines),
  }))
}

export interface DefinedTermSetJsonLdInput {
  /** Canonical path of the glossary page. */
  path: string
  name: string
  terms: ReadonlyArray<{ name: string; description: string }>
}

/** schema.org DefinedTermSet for a glossary, one DefinedTerm per entry. */
export function createDefinedTermSetJsonLd(
  input: DefinedTermSetJsonLdInput
): JsonLdObject {
  const pageUrl = absoluteUrl(input.path)
  const setId = `${pageUrl}#terms`

  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'DefinedTermSet',
    '@id': setId,
    name: input.name,
    url: pageUrl,
    inLanguage: siteConfig.defaultLocale,
    hasDefinedTerm: input.terms.map((term) => ({
      '@type': 'DefinedTerm',
      name: term.name,
      description: term.description,
      inDefinedTermSet: setId,
    })),
  }
}

export interface BookJsonLdInput {
  /** Canonical path of the page about the book. */
  path: string
  name: string
  description: string
  authors: ReadonlyArray<string>
}

export function createBookJsonLd(input: BookJsonLdInput): JsonLdObject {
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'Book',
    name: input.name,
    description: input.description,
    url: absoluteUrl(input.path),
    inLanguage: siteConfig.defaultLocale,
    author: input.authors.map((name) => ({ '@type': 'Person', name })),
  }
}

export interface ZineJsonLdInput {
  /** Canonical path of the zine's reader page. */
  path: string
  name: string
  description: string
  /** Path of the PDF the reader shows. */
  pdfPath: string
}

/**
 * A zine is a CreativeWork rather than a PublicationIssue: most are one-off
 * publications with no series to be an issue of.
 */
export function createZineJsonLd(input: ZineJsonLdInput): JsonLdObject {
  return {
    '@context': SCHEMA_CONTEXT,
    '@type': 'CreativeWork',
    name: input.name,
    description: input.description,
    url: absoluteUrl(input.path),
    genre: 'Zine',
    inLanguage: siteConfig.defaultLocale,
    publisher: {
      '@type': 'Organization',
      '@id': `${absoluteUrl('')}/#organization`,
      name: siteConfig.name,
      url: absoluteUrl(''),
    },
    encoding: {
      '@type': 'MediaObject',
      contentUrl: absoluteUrl(input.pdfPath),
      encodingFormat: 'application/pdf',
    },
  }
}
