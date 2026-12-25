import { getPageCopy } from '@repo/content/loaders'
import { isActiveLocale } from '@repo/content/locales'
import type { CoalitionPartnerCopySection } from '@repo/content/schemas'
import { REQUIRED_FIELDS_BY_FORM } from '@repo/funnel'

import {
  AfformPageIntro,
  ConnectFormSection,
  ConnectPageLayout,
} from '@/components/sections/connect'
import { ROUTES } from '@/constants/routes'
import { env } from '@/lib/env'
import {
  AFFORM,
  AFFORM_NAME,
} from '@/lib/funnel-forms/afform-coalition-partner'
import { AFFORM_OPTIONS } from '@/lib/funnel-forms/afform-options'
import { withHearAboutField } from '@/lib/funnel-forms/hear-about-field'
import { createPageMetadata } from '@/lib/page-metadata'
import { createSectionFinder } from '@/lib/page-sections'

const ROUTE = ROUTES.coalitionPartner
const findSection = createSectionFinder('coalition-partner')

export const generateMetadata = createPageMetadata(ROUTE)

function getAfformSubmitApiUrl() {
  const base = env.NEXT_PUBLIC_LOGOS_API_URL
  return base ? `${base.replace(/\/+$/, '')}/api/public/afform-submit` : ''
}

export default async function CoalitionPartnerPage({
  params,
}: {
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params
  if (!isActiveLocale(locale)) {
    throw new Error(`CoalitionPartnerPage received non-active locale "${locale}"`)
  }

  const page = await getPageCopy(ROUTE, locale)
  const copy = findSection<CoalitionPartnerCopySection>(
    page.sections,
    'coalitionPartnerCopy',
    'coalitionPartner.copy'
  )

  return (
    <ConnectPageLayout
      accessibleHeading={copy.heading}
      intro={
        copy.intro ? (
          <AfformPageIntro text={copy.intro} />
        ) : undefined
      }
    >
      <ConnectFormSection
        afform={withHearAboutField(AFFORM)}
        afformOptions={AFFORM_OPTIONS}
        requiredFields={REQUIRED_FIELDS_BY_FORM[AFFORM_NAME]}
        apiEndpoint={getAfformSubmitApiUrl()}
        pagePrivacy={copy.privacy}
        pagePrivacyLink={copy.privacyLink}
        extraPayload={{ formName: AFFORM_NAME }}
      />
    </ConnectPageLayout>
  )
}
