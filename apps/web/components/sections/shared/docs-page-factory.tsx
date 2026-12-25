/**
 * Builds the `generateMetadata` + default page export for a docs-style legal
 * page (security, privacy-policy, terms-and-conditions, testnet-faqs).
 * Each of those pages is identical apart from its markdown source file, route
 * path, and TOC key, so this factory eliminates the boilerplate per page.
 *
 * Content lives in `content/legal/<slug>.md` and is loaded + validated by
 * `getLegalDoc`. The markdown frontmatter owns the page's SEO title,
 * description, and visible heading; the body is rendered with `LegalMarkdown`.
 *
 * Usage:
 *   const { generateMetadata, Page } = createDocsPage({
 *     slug: 'security',
 *     path: ROUTES.security,
 *     activeKey: 'security',
 *   })
 *   export { generateMetadata }
 *   export default Page
 */
import type { ReactNode } from 'react'
import { setRequestLocale } from 'next-intl/server'

import { JsonLd } from '@/components/seo/json-ld'
import { getLegalDoc } from '@/lib/legal-content'
import { createDefaultMetadata } from '@/lib/metadata'
import {
  createFaqPageJsonLd,
  splitMarkdownSections,
} from '@/lib/page-structured-data'

import { DocsPageShell } from './docs-page-shell'
import { DocsToc, type DocsTocKey } from './docs-toc'
import { LegalMarkdown } from './legal-markdown'

type RouteParams = { params: Promise<{ locale: string }> }

const FAQ_QUESTION_HEADING_LEVEL = 2

type DocsPageConfig = {
  /** Markdown source basename under `content/legal/`, e.g. `security`. */
  slug: string
  /** Canonical route path from `ROUTES` — used for SEO metadata. */
  path: string
  /**
   * The document is a list of questions, one per `##` heading, each followed
   * by its answer. Adds FAQPage structured data built from them.
   */
  isFaq?: boolean
} & (
  | {
      /** Sidebar TOC entry to highlight as active. */
      activeKey: DocsTocKey
    }
  | {
      /** Own sidebar, for documents outside the site-wide docs set. */
      nav: ReactNode
    }
)

export function createDocsPage(config: DocsPageConfig) {
  const { slug, path, isFaq = false } = config
  const nav =
    'nav' in config ? config.nav : <DocsToc activeKey={config.activeKey} />

  async function generateMetadata({ params }: RouteParams) {
    const { locale } = await params
    setRequestLocale(locale)
    const { title, description } = getLegalDoc(slug)
    return createDefaultMetadata({ title, description, locale, path })
  }

  async function Page({ params }: RouteParams) {
    const { locale } = await params
    setRequestLocale(locale)
    const { heading, body } = getLegalDoc(slug)

    return (
      <>
        {isFaq && (
          <JsonLd
            data={createFaqPageJsonLd(
              splitMarkdownSections(body, FAQ_QUESTION_HEADING_LEVEL).map(
                (section) => ({
                  question: section.heading,
                  answer: section.text,
                })
              )
            )}
          />
        )}
        <DocsPageShell nav={nav}>
          <h1 className="text-eyebrow w-full text-brand-dark-green">
            {heading}
          </h1>
          <LegalMarkdown body={body} />
        </DocsPageShell>
      </>
    )
  }

  return { generateMetadata, Page }
}
