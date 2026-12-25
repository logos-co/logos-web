import { getPageCopy } from '@repo/content/loaders'
import { isActiveLocale } from '@repo/content/locales'
import type { RoadmapCopySection } from '@repo/content/schemas'

import { RoadmapPage } from '@/components/sections/roadmap'
import { JsonLd } from '@/components/seo/json-ld'
import { ROUTES } from '@/constants/routes'
import { createPageMetadata } from '@/lib/page-metadata'
import { createFaqPageJsonLd } from '@/lib/page-structured-data'
import { createSectionFinder } from '@/lib/page-sections'

const ROUTE = ROUTES.roadmap

export const generateMetadata = createPageMetadata(ROUTE)

const findSection = createSectionFinder('roadmap')

export default async function RoadmapRoutePage({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  if (!isActiveLocale(locale)) {
    throw new Error(`RoadmapRoutePage received non-active locale "${locale}"`)
  }

  const page = await getPageCopy(ROUTE, locale)
  const data = findSection<RoadmapCopySection>(
    page.sections,
    'roadmapCopy',
    'roadmap.copy'
  )

  return (
    <>
      <JsonLd
        data={createFaqPageJsonLd(
          data.faqs.items.map((item) => ({
            question: item.question,
            answer: item.answer.map((paragraph) => paragraph.text).join(' '),
          }))
        )}
      />
      <RoadmapPage data={data} />
    </>
  )
}
