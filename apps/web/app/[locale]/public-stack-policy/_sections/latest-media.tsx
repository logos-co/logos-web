import Image from 'next/image'
import type { PublicStackPolicyCopySection } from '@repo/content/schemas'

import { ButtonArrowIcon } from '@/components/ui'
import type { BlogArticleListingRow } from '@/lib/blog-engine'
import { MediaLink } from '@/app/[locale]/media/_sections/blog-atoms'

import { ArticleRow } from './article-row'
import { SectionHeading, sectionHeadingId } from './atoms'

export const FEATURED_ARTICLE_COUNT = 2
export const LISTED_ARTICLE_COUNT = 4

function FeaturedCard({
  article,
  kind,
  cta,
}: {
  article: BlogArticleListingRow
  kind: string
  cta: string
}) {
  const hasSummary =
    article.summary.length > 0 && article.summary !== article.description
  return (
    <li>
      <MediaLink href={article.href} className="psp-media-card cursor-pointer">
        <div className="psp-media-image">
          <Image
            src={article.cardImage}
            alt=""
            fill
            sizes="(min-width: 768px) calc((100vw - 60px) / 2), calc(100vw - 48px)"
            className="psp-cover"
          />
        </div>
        <div className="psp-media-text">
          <p className="psp-kind">{kind}</p>
          <h3 className="psp-display">{article.title}</h3>
          {article.description && (
            <p className="psp-body-l psp-media-short">{article.description}</p>
          )}
          {hasSummary && <p className="psp-media-long">{article.summary}</p>}
        </div>
        <span className="psp-card-link">
          <span className="psp-cta inline-flex items-center gap-1.5 text-brand-dark-green">
            <span className="font-mono text-xs leading-[1.35] font-semibold whitespace-nowrap uppercase">
              {cta}
            </span>
            <ButtonArrowIcon />
          </span>
        </span>
      </MediaLink>
    </li>
  )
}

export function LatestMedia({
  copy,
  articles,
}: {
  copy: PublicStackPolicyCopySection['latestMedia']
  articles: BlogArticleListingRow[]
}) {
  const headingId = sectionHeadingId('latest-media')
  const featured = articles.slice(0, FEATURED_ARTICLE_COUNT)
  const listed = articles.slice(
    FEATURED_ARTICLE_COUNT,
    FEATURED_ARTICLE_COUNT + LISTED_ARTICLE_COUNT
  )
  return (
    <section
      id="latest-media"
      aria-labelledby={headingId}
      className="psp-section psp-latest-media"
    >
      <SectionHeading id={headingId}>{copy.heading}</SectionHeading>
      <ul className="psp-media-grid">
        {featured.map((article, index) => (
          <FeaturedCard
            key={article.href}
            article={article}
            kind={copy.kind}
            cta={copy.featuredCtas[index]}
          />
        ))}
      </ul>
      <ul className="psp-article-rows">
        {listed.map((article) => (
          <ArticleRow key={article.href} article={article} />
        ))}
      </ul>
    </section>
  )
}
