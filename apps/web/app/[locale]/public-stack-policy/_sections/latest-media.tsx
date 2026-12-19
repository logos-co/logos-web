import type { PublicStackPolicyCopySection } from '@repo/content/schemas'

import { SectionHeading, sectionHeadingId } from './atoms'
import { MediaEntry } from './media-entry'

export function LatestMedia({
  copy,
}: {
  copy: PublicStackPolicyCopySection['latestMedia']
}) {
  const headingId = sectionHeadingId('latest-media')
  return (
    <section
      id="latest-media"
      aria-labelledby={headingId}
      className="psp-section psp-latest-media"
    >
      <SectionHeading id={headingId}>{copy.heading}</SectionHeading>
      <ul className="psp-article-rows">
        {copy.entries.map((entry) => (
          <MediaEntry key={entry.href} entry={entry} />
        ))}
      </ul>
    </section>
  )
}
