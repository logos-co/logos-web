import { MediaFragmentNavigation } from '../components/media-fragment-navigation'
import { articleHeroVisibility } from '../content'
import type { MediaImageResolver } from '../types'

import { ArticleBody } from './article-body'
import { ArticleFooter } from './article-footer'
import { ArticleHero } from './article-hero'
import { ArticleSidebar } from './article-sidebar'
import type { ArticleBreadcrumbProps, ArticleDetailSectionProps } from './types'

interface ArticleDetailPageProps
  extends ArticleDetailSectionProps, ArticleBreadcrumbProps {
  canonicalUrl: string
  /** Hides a cover or summary the body already starts with. */
  hideDuplicateHero?: boolean
  resolveImages?: MediaImageResolver
}

const keepImages: MediaImageResolver = (post) => post

export function ArticleDetailPage({
  article: source,
  breadcrumbs,
  copy,
  canonicalUrl,
  hideDuplicateHero = false,
  resolveImages = keepImages,
}: ArticleDetailPageProps) {
  const article = resolveImages(source)
  return (
    <div
      data-media-anchor-prefix={article.mediaAnchorPrefix}
      className="media-detail-page bg-accent-tan pt-6 text-brand-dark-green lg:pt-[52px]"
    >
      <MediaFragmentNavigation prefix={article.mediaAnchorPrefix} />
      <div className="mx-auto grid w-full max-w-[1440px] grid-cols-1 px-4 pb-24 md:grid-cols-[repeat(16,minmax(0,1fr))] md:gap-4 lg:px-0">
        <ArticleSidebar
          contentsLabel={copy.contents}
          title={article.title}
          toc={article.toc}
          prefix={article.mediaAnchorPrefix}
        />
        <article className="flex min-w-0 max-w-[700px] flex-col gap-4 md:col-span-10 md:col-start-6 lg:col-span-8 lg:col-start-5">
          <ArticleHero
            article={article}
            breadcrumbs={breadcrumbs}
            copy={copy}
            canonicalUrl={canonicalUrl}
            visibility={articleHeroVisibility(article, hideDuplicateHero)}
          />
          <ArticleBody
            article={article}
            interactiveContentLabel={copy.interactiveContent}
          />
          <ArticleFooter
            copy={copy}
            footnotes={article.footnotes}
            relatedArticles={article.relatedArticles}
            articlesFromSameAuthors={article.articlesFromSameAuthors}
            article={article}
            canonicalUrl={canonicalUrl}
          />
        </article>
      </div>
    </div>
  )
}
