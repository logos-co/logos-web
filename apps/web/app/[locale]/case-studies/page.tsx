import { getPageCopy } from '@repo/content/loaders'
import { isActiveLocale } from '@repo/content/locales'

import { ROUTES } from '@/constants/routes'
import { createPageMetadata } from '@/lib/page-metadata'

import { Cases } from './_sections/cases'
import { Closing } from './_sections/closing'
import { createCopy } from './_sections/copy'
import { rhymesText } from './_sections/fonts'
import { Hero } from './_sections/hero'
import { NextCase } from './_sections/next-case'
import { Paths } from './_sections/paths'
import './case-studies.css'

export async function generateMetadata(props: {
  params: Promise<{ locale: string }>
}) {
  const metadata = await createPageMetadata(ROUTES.caseStudies)(props)
  return { ...metadata, robots: { index: false, follow: true } }
}

export default async function CaseStudiesPage({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  if (!isActiveLocale(locale)) {
    throw new Error(`Unsupported case studies locale "${locale}"`)
  }

  const page = await getPageCopy(ROUTES.caseStudies, locale)
  const copy = page.sections.find(
    (section) => section.componentType === 'caseStudiesIndexCopy'
  )
  if (!copy) throw new Error('Missing case studies index copy')

  const t = createCopy(copy.lineBreaks)

  return (
    <div className={`csi ${rhymesText.variable}`}>
      <Hero copy={copy.hero} t={t} />
      <Cases intro={copy.intro} cases={copy.cases} t={t} />
      <NextCase copy={copy.next} t={t} />
      <Paths copy={copy.paths} t={t} />
      <Closing copy={copy.closing} t={t} />
    </div>
  )
}
