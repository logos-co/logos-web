'use client'

import { EXTERNAL_URLS } from '@/constants/routes'
import { useBasecampInstallLink } from '@/lib/use-basecamp-install-link'

import { CaseStudyButton } from './shared'

export function InstallButton({ label }: { label: string }) {
  const link = useBasecampInstallLink({
    label,
    href: EXTERNAL_URLS.basecampRelease,
  })

  return <CaseStudyButton {...link}>{label}</CaseStudyButton>
}
