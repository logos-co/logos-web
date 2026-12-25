import { getPageCopy } from '@repo/content/loaders'
import type { Language } from '@repo/content/schemas'

import { JsonLd } from '@/components/seo/json-ld'
import { ROUTES } from '@/constants/routes'
import siteConfig from '@/constants/site-config'
import { createBreadcrumbListJsonLd } from '@/lib/structured-data'

interface CaseStudyBreadcrumbProps {
  locale: Language
  /** Canonical path of the case study. */
  path: string
  /** Used when the index does not list the study. */
  fallbackName: string
}

/** The index's SEO title ends with the site name: "Case Studies | Logos". */
const BRAND_SUFFIX = ` | ${siteConfig.name}`

const withoutBrand = (title: string): string =>
  title.endsWith(BRAND_SUFFIX) ? title.slice(0, -BRAND_SUFFIX.length) : title

/**
 * Breadcrumb structured data for a case study. The study is named as the
 * index names it ("RAILGUN"), since a study's own title can be a sentence.
 */
export async function CaseStudyBreadcrumb({
  locale,
  path,
  fallbackName,
}: CaseStudyBreadcrumbProps) {
  const index = await getPageCopy(ROUTES.caseStudies, locale)
  const listed = index.sections
    .find((section) => section.componentType === 'caseStudiesIndexCopy')
    ?.cases.find((study) => study.action.href === path)

  return (
    <JsonLd
      data={createBreadcrumbListJsonLd(
        [
          { name: siteConfig.name, path: ROUTES.home },
          { name: withoutBrand(index.title), path: ROUTES.caseStudies },
          { name: listed?.name ?? fallbackName, path },
        ],
        locale
      )}
    />
  )
}
