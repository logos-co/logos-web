import type { GatewayCopySection } from '@repo/content/schemas'

import { ButtonArrowIcon } from '@/components/ui'
import { ROUTES } from '@/constants/routes'
import { Link } from '@/i18n/navigation'
import { CaseStudyButton, Copy, FigureAsset } from './shared'

export function Closing({ copy }: { copy: GatewayCopySection['closing'] }) {
  return (
    <section
      className="gateway-section gateway-dark gateway-closing"
      data-header-tone="dark"
    >
      <h2 className="gateway-closing-heading" data-muster-connections>
        <span>
          <Copy value={copy.left} />
        </span>
        <span className="gateway-closing-line" aria-hidden="true">
          <FigureAsset
            desktop="closing-node"
            mobile="closing-node-mobile"
            width={9}
            height={9}
          />
          <FigureAsset
            desktop="closing-node"
            mobile="closing-node-mobile"
            width={9}
            height={9}
          />
        </span>
        <span>
          <Copy value={copy.right} />
        </span>
      </h2>
      <div className="gateway-split">
        <div>
          <p className="gateway-lead">
            <Copy value={copy.body} />
          </p>
          <div className="gateway-actions">
            <CaseStudyButton href={ROUTES.atomicSwapsRfp}>
              {copy.cta}
            </CaseStudyButton>
          </div>
        </div>
        <p className="gateway-closing-note">
          <Copy value={copy.note} />
        </p>
      </div>
      <nav className="gateway-next-case">
        <Link href={ROUTES.caseStudies} className="cursor-pointer">
          {copy.allCaseStudies}
        </Link>
        <Link
          href={ROUTES.railgun}
          className="gateway-next-link cursor-pointer"
        >
          <strong>{copy.nextProject}</strong>
          <ButtonArrowIcon />
        </Link>
      </nav>
    </section>
  )
}
