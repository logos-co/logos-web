import type { GatewayCopySection } from '@repo/content/schemas'

import { ROUTES } from '@/constants/routes'
import { CaseStudyButton, Copy, FigureAsset, SectionHeading } from './shared'

export function Prifi({ copy }: { copy: GatewayCopySection['prifi'] }) {
  return (
    <section className="gateway-section gateway-gray">
      <SectionHeading title={copy.title} body={copy.body} />
      <ol className="gateway-timeline" data-muster-connections>
        {copy.stages.map((stage, index) => (
          <li key={index}>
            <span>
              <Copy value={stage} />
            </span>
            <FigureAsset
              desktop="stage-node"
              mobile="stage-node-mobile"
              width={8}
              height={8}
              className="gateway-stage-node"
            />
            {index < copy.stages.length - 1 && (
              <FigureAsset
                desktop={
                  index < 3 ? 'stage-link-mobile' : 'stage-link-alt-mobile'
                }
                width={40}
                height={1}
                className="gateway-stage-mobile-link"
              />
            )}
          </li>
        ))}
      </ol>
      <div className="gateway-prifi-cards">
        {copy.cards.map(({ badge, title, body }, index) => (
          <article className="gateway-card" key={index}>
            {badge && (
              <span className="gateway-badge">
                <Copy value={badge} />
              </span>
            )}
            <h3>
              <Copy value={title} />
            </h3>
            <p>
              <Copy value={body} />
            </p>
          </article>
        ))}
      </div>
      <div className="gateway-actions">
        <CaseStudyButton href={ROUTES.prifi}>{copy.cta}</CaseStudyButton>
      </div>
    </section>
  )
}
