import Image from 'next/image'
import type { PublicStackPolicyCopySection } from '@repo/content/schemas'

import { MediaLink } from '@/app/[locale]/media/_sections/blog-atoms'

import { ArrowCta, Lines, SectionHeading, sectionHeadingId } from './atoms'
import { MediaEntry } from './media-entry'

type LatestMediaCopy = PublicStackPolicyCopySection['latestMedia']

function FeaturedCard({ item }: { item: LatestMediaCopy['featured'][number] }) {
  return (
    <li>
      <MediaLink href={item.href} className="psp-media-card cursor-pointer">
        <div className="psp-media-image">
          <Image
            src={item.image.src}
            alt={item.image.alt}
            fill
            sizes="(min-width: 768px) calc((100vw - 60px) / 2), calc(100vw - 48px)"
            className="psp-cover"
          />
        </div>
        <div className="psp-media-text">
          <p className="psp-kind">{item.kind}</p>
          <h3 className="psp-display">
            <Lines>{item.title}</Lines>
          </h3>
        </div>
        <span className="psp-card-link">
          <ArrowCta label={item.cta} />
        </span>
      </MediaLink>
    </li>
  )
}

export function LatestMedia({ copy }: { copy: LatestMediaCopy }) {
  const headingId = sectionHeadingId('latest-media')
  return (
    <section
      id="latest-media"
      aria-labelledby={headingId}
      className="psp-section psp-latest-media"
    >
      <SectionHeading id={headingId}>{copy.heading}</SectionHeading>
      <ul className="psp-media-grid">
        {copy.featured.map((item) => (
          <FeaturedCard key={item.href} item={item} />
        ))}
      </ul>
      <ul className="psp-article-rows">
        {copy.entries.map((entry) => (
          <MediaEntry key={entry.href} entry={entry} />
        ))}
      </ul>
    </section>
  )
}
