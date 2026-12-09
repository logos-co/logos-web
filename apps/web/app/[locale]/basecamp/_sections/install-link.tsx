'use client'

import type { ReactNode } from 'react'
import type { CTA } from '@repo/content/schemas'

import type { BasecampInstallationPurpose } from '@/lib/basecamp-download-target'
import { useBasecampInstallLink } from '@/lib/use-basecamp-install-link'

export function InstallLink({
  cta,
  children,
  className = '',
  purpose,
}: {
  cta: CTA
  children?: ReactNode
  className?: string
  purpose?: BasecampInstallationPurpose
}) {
  const resolved = useBasecampInstallLink(cta, purpose)
  return (
    <a
      {...resolved}
      className={`bc-button cursor-pointer ${className}`}
      data-umami-event-name={cta.label}
    >
      {children ?? cta.label}
    </a>
  )
}
