import { getPageCopy } from '@repo/content/loaders'
import { isActiveLocale } from '@repo/content/locales'
import type { PublicStackPolicyCopySection } from '@repo/content/schemas'

import { ROUTES } from '@/constants/routes'
import { getBlogArticleListing } from '@/lib/blog-engine'
import { createPageMetadata } from '@/lib/page-metadata'
import { createSectionFinder } from '@/lib/page-sections'

import { rhymesText } from './_sections/fonts'
import { Hero } from './_sections/hero'
import {
  FEATURED_ARTICLE_COUNT,
  LatestMedia,
  LISTED_ARTICLE_COUNT,
} from './_sections/latest-media'
import { Library } from './_sections/library'
import { Subnav } from './_sections/subnav'
import { WhatWeDo } from './_sections/what-we-do'
import { WhatWeLookAt } from './_sections/what-we-look-at'
import './public-stack-policy.css'
import './responsive.css'

const ROUTE = ROUTES.publicStackPolicy

const findSection = createSectionFinder('public-stack-policy')

const pageMetadata = createPageMetadata(ROUTE)

export async function generateMetadata(
  args: Parameters<typeof pageMetadata>[0]
) {
  return {
    ...(await pageMetadata(args)),
    robots: { index: false, follow: false },
  }
}

export default async function PublicStackPolicyPage({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  if (!isActiveLocale(locale)) {
    throw new Error(
      `PublicStackPolicyPage received non-active locale "${locale}"`
    )
  }

  const [page, listing] = await Promise.all([
    getPageCopy(ROUTE, locale),
    getBlogArticleListing(),
  ])
  const articles = listing
    .filter((article) => article.cardImage.length > 0)
    .slice(0, FEATURED_ARTICLE_COUNT + LISTED_ARTICLE_COUNT)
  if (articles.length === 0) {
    throw new Error('Public Stack Policy page requires at least one article')
  }

  const copy = findSection<PublicStackPolicyCopySection>(
    page.sections,
    'publicStackPolicyCopy',
    'publicStackPolicy.copy'
  )

  return (
    <div className={`psp ${rhymesText.variable}`}>
      <Hero copy={copy.hero} />
      <Subnav copy={copy.subnav} />
      <WhatWeDo copy={copy.whatWeDo} />
      <WhatWeLookAt copy={copy.whatWeLookAt} />
      <LatestMedia copy={copy.latestMedia} articles={articles} />
      <Library copy={copy.library} />
    </div>
  )
}
