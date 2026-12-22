import { createHash } from 'node:crypto'

import { htmlToLexical, type PressUploadLookup } from './html-to-lexical'
import type { LexicalValue } from './lexical-nodes'
import { lexicalToHtml, type PressMediaLookup } from './lexical-to-html'

export interface PressHtmlSource {
  html: string
  rendered: string
  unsupported: string[]
}

export type PressHtmlSources = Partial<Record<string, PressHtmlSource>>

export const PRESS_RICH_TEXT_FIELDS = [
  'summary',
  'body',
  'credits',
  'transcript',
  'description',
] as const
export type PressRichTextField = (typeof PRESS_RICH_TEXT_FIELDS)[number]

const hash = (value: string): string =>
  createHash('sha256').update(value).digest('hex')

export const mediaFromUploads = (
  uploads: PressUploadLookup
): PressMediaLookup =>
  new Map([...uploads.values()].map((upload) => [String(upload.id), upload]))

export const seedRichText = (
  html: string,
  uploads: PressUploadLookup
): { value: LexicalValue; source: PressHtmlSource } => {
  const { value, unsupported } = htmlToLexical(html, uploads)
  return {
    value,
    source: {
      html,
      rendered: hash(lexicalToHtml(value, mediaFromUploads(uploads))),
      unsupported,
    },
  }
}

export const isSourceCurrent = (
  value: unknown,
  source: PressHtmlSource | undefined,
  media: PressMediaLookup
): boolean => {
  if (!source) return false
  try {
    return hash(lexicalToHtml(value, media)) === source.rendered
  } catch {
    return false
  }
}

export const richTextToHtml = (
  value: unknown,
  source: PressHtmlSource | undefined,
  media: PressMediaLookup
): string =>
  source && isSourceCurrent(value, source, media)
    ? source.html
    : lexicalToHtml(value, media)

export const parseHtmlSources = (value: unknown): PressHtmlSources => {
  if (typeof value !== 'object' || value === null || Array.isArray(value))
    return {}
  const sources: PressHtmlSources = {}
  for (const [field, entry] of Object.entries(value)) {
    if (
      typeof entry === 'object' &&
      entry !== null &&
      typeof (entry as PressHtmlSource).html === 'string' &&
      typeof (entry as PressHtmlSource).rendered === 'string' &&
      Array.isArray((entry as PressHtmlSource).unsupported)
    )
      sources[field] = entry as PressHtmlSource
  }
  return sources
}
