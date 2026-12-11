import Image from 'next/image'
import { LogosMark, LogosWordmark } from '@acid-info/logos-ui'
import type { GatewayCopySection } from '@repo/content/schemas'

import { AllCaseStudiesLink } from '../../_shared/all-case-studies-link'
import { Copy, imagePath } from './shared'

export function Cover({
  copy,
  allCaseStudies,
}: {
  copy: GatewayCopySection['cover']
  allCaseStudies: string
}) {
  return (
    <header
      className="gateway-cover gateway-dark"
      data-case-study-poster
      data-header-tone="dark"
    >
      <div className="gateway-cover-brand">
        <span className="gateway-logos-lockup">
          <span className="sr-only">Logos</span>
          <LogosMark size={18.8} />
          <LogosWordmark />
        </span>
        <span aria-hidden="true">×</span>
        <Image
          className="gateway-project-lockup"
          src={`${imagePath}/gateway-logo-white.png`}
          alt={copy.project}
          width={2172}
          height={724}
        />
        <AllCaseStudiesLink label={allCaseStudies} />
      </div>
      <div className="gateway-cover-photo">
        <Image
          src={`${imagePath}/misty-gorge.png`}
          alt=""
          width={2172}
          height={724}
          preload
        />
      </div>
      <div className="gateway-cover-copy">
        <h1>
          <Copy value={copy.title} />
        </h1>
        <p className="gateway-cover-note">
          <Copy value={copy.note} />
        </p>
      </div>
    </header>
  )
}
