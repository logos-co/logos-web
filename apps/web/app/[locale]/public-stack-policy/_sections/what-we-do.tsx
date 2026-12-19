import Image from 'next/image'
import type { PublicStackPolicyCopySection } from '@repo/content/schemas'

import { ArrowCta, Lines, SectionHeading, sectionHeadingId } from './atoms'

const IMAGE_SIZES =
  '(min-width: 1280px) calc((100vw - 96px) / 4), (min-width: 480px) calc((100vw - 76px) / 2), calc(100vw - 48px)'

export function WhatWeDo({
  copy,
}: {
  copy: PublicStackPolicyCopySection['whatWeDo']
}) {
  const headingId = sectionHeadingId('what-we-do')
  return (
    <section
      id="what-we-do"
      aria-labelledby={headingId}
      className="psp-section psp-what-we-do"
    >
      <SectionHeading id={headingId}>{copy.heading}</SectionHeading>
      <ul className="psp-do-grid">
        {copy.cards.map((card) => (
          <li key={card.title} className="psp-do-card">
            <div className="psp-do-image">
              <Image
                src={card.image.src}
                alt={card.image.alt}
                fill
                sizes={IMAGE_SIZES}
                className="psp-cover"
              />
            </div>
            <div className="psp-do-text">
              <h3 className="psp-display">{card.title}</h3>
              <p className="psp-body-l">
                <Lines>{card.body}</Lines>
              </p>
            </div>
            <div className="psp-card-link">
              <ArrowCta label={card.cta.label} href={card.cta.href} />
            </div>
          </li>
        ))}
      </ul>
    </section>
  )
}
