import Image from 'next/image'
import type { GatewayCopySection } from '@repo/content/schemas'

import { EXTERNAL_URLS, ROUTES } from '@/constants/routes'
import { InstallButton } from './install-button'
import { CaseStudyButton, Copy, imagePath } from './shared'

const destinations = [
  [],
  [ROUTES.rfps],
  [EXTERNAL_URLS.docs, ROUTES.rfps, ROUTES.lambdaPrize],
  [EXTERNAL_URLS.gatewayAtomicSwapsRepository],
]

export function Build({ copy }: { copy: GatewayCopySection['build'] }) {
  return (
    <section className="gateway-section gateway-build">
      <div className="gateway-split">
        <Image
          className="gateway-build-photo"
          src={`${imagePath}/circuit-board.png`}
          alt=""
          width={1536}
          height={1024}
        />
        <div className="gateway-section-heading">
          <h2>
            <Copy value={copy.title} />
          </h2>
          <p>
            <Copy value={copy.body} />
          </p>
        </div>
      </div>
      <div className="gateway-split gateway-build-cards">
        {copy.cards.map(({ title, body, labels }, index) => (
          <article
            className={`gateway-card ${index === 0 ? 'gateway-dark' : ''}`}
            key={index}
          >
            <h3>
              <Copy value={title} />
            </h3>
            <p>
              <Copy value={body} />
            </p>
            <div className="gateway-actions">
              {index === 0 ? (
                <InstallButton label={labels[0]} />
              ) : (
                destinations[index].map((href, labelIndex) => (
                  <CaseStudyButton key={href} href={href}>
                    {labels[labelIndex]}
                  </CaseStudyButton>
                ))
              )}
            </div>
          </article>
        ))}
      </div>
    </section>
  )
}
