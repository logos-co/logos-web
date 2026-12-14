import Image from 'next/image'
import { useTranslations } from 'next-intl'

import type { BlogArticleRow } from '@/lib/blog-engine'
import { MediaLink } from '@/app/[locale]/media/_sections/blog-atoms'

export function ArticleRow({ article }: { article: BlogArticleRow }) {
  const t = useTranslations('articleListing')
  const titleRest = article.titleSerif
    ? article.title.replace(article.titleSerif, '').trim()
    : article.title

  return (
    <li>
      <MediaLink href={article.href} className="psp-article-row cursor-pointer">
        <span className="psp-article-thumb">
          {article.thumbnailImage && (
            <Image
              src={article.thumbnailImage}
              alt=""
              fill
              sizes="107px"
              className="psp-cover"
            />
          )}
        </span>
        <span className="psp-article-main">
          <span className="psp-article-meta">
            <span>{article.date}</span>
            <span className="psp-article-dot" aria-hidden="true" />
            <span>{article.author}</span>
          </span>
          <span className="psp-article-title">
            {article.titleSerif && (
              <span className="psp-article-serif">{article.titleSerif}</span>
            )}
            <span className="psp-article-sans">{titleRest}</span>
          </span>
        </span>
        <span className="psp-article-summary">{article.description}</span>
        <span className="psp-article-time">
          {t('readingTime', { count: article.readingTime })}
        </span>
      </MediaLink>
    </li>
  )
}
