import type { PublicStackPolicyCopySection } from '@repo/content/schemas'

import { Lines, SectionHeading, sectionHeadingId } from './atoms'

export function WhatWeLookAt({
  copy,
}: {
  copy: PublicStackPolicyCopySection['whatWeLookAt']
}) {
  const headingId = sectionHeadingId('what-we-look-at')
  return (
    <section
      id="what-we-look-at"
      aria-labelledby={headingId}
      className="psp-section psp-what-we-look-at"
    >
      <SectionHeading id={headingId}>{copy.heading}</SectionHeading>
      <ul className="psp-focus-grid">
        {copy.cards.map((card) => (
          <li key={card.title} className="psp-focus-card">
            <h3 className="psp-body-l">
              <Lines>{card.title}</Lines>
            </h3>
            <p className="psp-focus-body">
              <Lines>{card.body}</Lines>
            </p>
          </li>
        ))}
      </ul>
    </section>
  )
}
