import siteConfig from '@/constants/site-config'
import { ROUTES } from '@/constants/routes'
import { absoluteUrl } from '@/lib/metadata'
import { createFaqPageJsonLd } from '@/lib/page-structured-data'
import {
  createBreadcrumbListJsonLd,
  createEventJsonLd,
  type JsonLdObject,
} from '@/lib/structured-data'

import {
  EVENT_DETAILS,
  FAQ,
  OG_IMAGE,
  SEO,
  type FaqBlock,
  type FaqLink,
} from './_content'

export function createFieldStationBreadcrumbJsonLd(
  locale: string
): JsonLdObject {
  return createBreadcrumbListJsonLd(
    [
      { name: siteConfig.name, path: ROUTES.home },
      { name: EVENT_DETAILS.name, path: ROUTES.fieldStation },
    ],
    locale
  )
}

/** schema.org Event for the residency, so search can show the dates and place. */
export function createFieldStationEventJsonLd(): JsonLdObject {
  return createEventJsonLd({
    path: ROUTES.fieldStation,
    name: EVENT_DETAILS.name,
    description: SEO.description,
    image: absoluteUrl(OG_IMAGE.src),
    startDate: EVENT_DETAILS.startDate,
    endDate: EVENT_DETAILS.endDate,
    place: {
      name: EVENT_DETAILS.venue,
      region: EVENT_DETAILS.region,
      countryCode: EVENT_DETAILS.countryCode,
    },
    partners: [EVENT_DETAILS.partner],
  })
}

/** A link as text: its address, led by its label when the label is not the address. */
function linkText({ label, href }: FaqLink): string {
  const url = href.startsWith('/') ? absoluteUrl(href) : href
  return label === href ? url : `${label}: ${url}`
}

const blockText = (block: FaqBlock): string =>
  'links' in block ? block.links.map(linkText).join(', ') : block.text

/** schema.org FAQPage for the questions the page answers. */
export function createFieldStationFaqJsonLd(): JsonLdObject {
  return createFaqPageJsonLd(
    FAQ.items.map((item) => ({
      question: item.title,
      answer: item.answer.map(blockText).join(' '),
    }))
  )
}
