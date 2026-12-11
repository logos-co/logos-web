import { getPageCopy } from '@repo/content/loaders'
import { isActiveLocale } from '@repo/content/locales'

import { CaseStudyMotion } from '@/components/case-study-motion'
import { ROUTES } from '@/constants/routes'
import { createPageMetadata } from '@/lib/page-metadata'
import { rhymesText } from './_sections/fonts'

import { Cover } from './_sections/cover'
import { Intro } from './_sections/intro'
import { Apps } from './_sections/apps'
import { Swap } from './_sections/swap'
import { Witness } from './_sections/witness'
import { Stack } from './_sections/stack'
import { Cryptography } from './_sections/cryptography'
import { Comparison } from './_sections/comparison'
import { Prifi } from './_sections/prifi'
import { Build } from './_sections/build'
import { Closing } from './_sections/closing'
import '../muster/muster-motion.css'
import './gateway.css'
import './gateway-diagrams.css'

const gatewayMetadata = createPageMetadata(ROUTES.gateway)

export async function generateMetadata(
  args: Parameters<typeof gatewayMetadata>[0]
) {
  return {
    ...(await gatewayMetadata(args)),
    robots: { index: false, follow: false },
  }
}

export default async function GatewayCaseStudyPage({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  if (!isActiveLocale(locale)) {
    throw new Error(`Unsupported Gateway locale "${locale}"`)
  }

  const page = await getPageCopy(ROUTES.gateway, locale)
  const copy = page.sections.find(
    (section) => section.componentType === 'gatewayCopy'
  )
  if (!copy) throw new Error('Missing Gateway case study copy')

  return (
    <CaseStudyMotion className={`gateway ${rhymesText.variable}`} revealContent>
      <div className="gateway-opening">
        <Cover copy={copy.cover} allCaseStudies={copy.closing.allCaseStudies} />
        <Intro copy={copy.intro} />
      </div>
      <Apps copy={copy.apps} />
      <Swap copy={copy.swap} phases={copy.cryptography.phases} />
      <Witness copy={copy.witness} />
      <Stack copy={copy.stack} />
      <Cryptography copy={copy.cryptography} />
      <Comparison copy={copy.comparison} />
      <Prifi copy={copy.prifi} />
      <Build copy={copy.build} />
      <Closing copy={copy.closing} />
    </CaseStudyMotion>
  )
}
