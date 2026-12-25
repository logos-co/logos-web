import './node-referral-programme.css'

import { getPageCopy } from '@repo/content/loaders'
import { isActiveLocale } from '@repo/content/locales'
import type { NodeReferralProgrammeCopySection } from '@repo/content/schemas'

import { CaseStudyMotion } from '@/components/case-study-motion'
import { JsonLd } from '@/components/seo/json-ld'
import { ROUTES } from '@/constants/routes'
import { createPageMetadata } from '@/lib/page-metadata'
import { createFaqPageJsonLd } from '@/lib/page-structured-data'
import { createSectionFinder } from '@/lib/page-sections'

import { NodeProgrammeBasecamp } from './_sections/basecamp'
import { NodeProgrammeFaqs } from './_sections/faqs'
import { NodeProgrammeHero } from './_sections/hero'

const findSection = createSectionFinder('node-programme')

export const generateMetadata = createPageMetadata(ROUTES.nodeProgramme)

export default async function NodeProgrammePage({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  if (!isActiveLocale(locale)) {
    throw new Error(`NodeProgrammePage received non-active locale "${locale}"`)
  }

  const page = await getPageCopy(ROUTES.nodeProgramme, locale)
  const data = findSection<NodeReferralProgrammeCopySection>(
    page.sections,
    'nodeReferralProgrammeCopy',
    'nodeReferralProgramme.copy'
  )

  return (
    <>
      <JsonLd
        data={createFaqPageJsonLd(
          data.faqs.items.map((item) => ({
            question: item.question,
            answer: item.answer.map((span) => span.text).join(''),
          }))
        )}
      />
      <CaseStudyMotion
        className="node-referral-programme bg-brand-off-white text-brand-dark-green"
        revealContent
      >
        <NodeProgrammeHero hero={data.hero} signup={data.signup} />
        <NodeProgrammeBasecamp data={data.basecamp} />
        <NodeProgrammeFaqs data={data.faqs} />
      </CaseStudyMotion>
    </>
  )
}
