'use client'

import { useBasecampInstallLink } from '@/lib/use-basecamp-install-link'

import { CtaLabel } from './page-link'

interface InstallCtaProps {
  cta: { label: string; href: string }
}

/** Points the Basecamp install CTA at the visitor's platform download. */
export function InstallCta({ cta }: InstallCtaProps) {
  const link = useBasecampInstallLink(cta)
  return (
    <a {...link} className="csi-cta csi-cta-dark">
      <CtaLabel label={cta.label} />
    </a>
  )
}
