import Image from 'next/image'
import type { PublicStackPolicyCopySection } from '@repo/content/schemas'

import { MediaLink } from '@/app/[locale]/media/_sections/blog-atoms'

import { Lines } from './atoms'

type Entry = PublicStackPolicyCopySection['latestMedia']['entries'][number]

export function MediaEntry({ entry }: { entry: Entry }) {
  return (
    <li>
      <MediaLink href={entry.href} className="psp-article-row cursor-pointer">
        <span className="psp-article-thumb">
          <Image
            src={entry.image.src}
            alt={entry.image.alt}
            fill
            sizes="107px"
            className="psp-cover"
          />
        </span>
        <span className="psp-article-main">
          <span className="psp-article-meta">
            <span>{entry.date}</span>
            <span className="psp-article-dot" aria-hidden="true" />
            {entry.author && <span>{entry.author}</span>}
          </span>
          <span className={`psp-article-title psp-article-${entry.titleFont}`}>
            <Lines>{entry.title}</Lines>
          </span>
        </span>
        <span className="psp-article-summary">
          {entry.summary.map((paragraph, index) => (
            <span key={index} className="psp-article-paragraph">
              {paragraph.map((line, lineIndex) => (
                <span key={lineIndex} className="psp-article-line">
                  <Lines>{line}</Lines>
                </span>
              ))}
            </span>
          ))}
        </span>
        <span className="psp-article-cta">{entry.cta}</span>
      </MediaLink>
    </li>
  )
}
