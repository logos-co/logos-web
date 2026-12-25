import { notFound } from 'next/navigation'
import { getTranslations } from 'next-intl/server'

import { isActiveLocale } from '@repo/content/locales'
import { ArticleDetailPage, type ArticleDetailCopy } from '@repo/media'
import type { BlogArticleDetail } from '@repo/media/content'

import { JsonLd } from '@/components/seo/json-ld'
import { ROUTES } from '@/constants/routes'
import { routing } from '@/i18n/routing'
import {
  getBlogArticleDetail,
  PressPostUnavailableError,
  getBlogArticleSlugs,
} from '@/lib/blog-content'
import { withLocalMediaImages } from '@/lib/media-image-manifest'
import pressPreviewSlugs from '@/lib/press-preview-articles.json'
import {
  absoluteUrl,
  createDefaultMetadata,
  truncateDescription,
} from '@/lib/metadata'
import {
  createArticleJsonLd,
  createBreadcrumbListJsonLd,
} from '@/lib/structured-data'
import { firstHtmlParagraph, firstText } from '@/lib/text-excerpt'

export const dynamicParams = false

/**
 * A post the CMS listed but that is unreadable during an outage, with
 * ALLOW_CONTENT_FETCH_FAILURE=1, renders the 404 page instead of stopping the
 * export. Every other failure still stops it.
 */
async function loadArticle(slug: string) {
  try {
    return await getBlogArticleDetail(slug)
  } catch (error) {
    if (error instanceof PressPostUnavailableError) notFound()
    throw error
  }
}

function getSocialImage(article: BlogArticleDetail) {
  const image = article.ogImage
  return image && image.width > 0 && image.height > 0
    ? image
    : article.coverImage
}

/**
 * An article the CMS holds no summary for would otherwise be described by the
 * site-wide description, the same words as the homepage.
 */
function getMetaDescription(article: BlogArticleDetail) {
  const description = firstText(
    article.summary,
    article.subtitle,
    firstHtmlParagraph(article.bodyHtml)
  )

  return description ? truncateDescription(description) : undefined
}

export async function generateStaticParams() {
  const slugs = await getBlogArticleSlugs()
  return routing.locales.flatMap((locale) =>
    slugs.map((slug) => ({
      locale,
      slug,
    }))
  )
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>
}) {
  const { locale, slug } = await params
  if (!isActiveLocale(locale)) {
    throw new Error(`generateMetadata received non-active locale "${locale}"`)
  }

  const article = await loadArticle(slug)
  return createDefaultMetadata({
    title: `${article.title} | Logos`,
    description: getMetaDescription(article),
    locale,
    path: ROUTES.mediaArticle(article.slug),
    noindex: article.isDraft,
    image: getSocialImage(article),
    openGraphType: 'article',
    publishedTime: article.publishedAt,
    modifiedTime: article.modifiedAt,
    authors: article.authors.map((author) => author.name),
  })
}

export default async function ArticlePage({
  params,
}: {
  params: Promise<{ locale: string; slug: string }>
}) {
  const { locale, slug } = await params
  if (!isActiveLocale(locale)) {
    throw new Error(`ArticlePage received non-active locale "${locale}"`)
  }

  // The slug came from generateStaticParams, so a failure here means the CMS
  // is down or the content is malformed, and the export should stop rather
  // than publish a 404 in place of a real page (loadArticle has the one outage
  // exception).
  const [article, t] = await Promise.all([
    loadArticle(slug),
    getTranslations('mediaDetail'),
  ])

  const copy: ArticleDetailCopy = {
    breadcrumb: t('breadcrumbs.label'),
    contents: t('article.contents'),
    share: t('article.share'),
    copied: t('article.copied'),
    relatedArticles: t('article.relatedArticles'),
    fromSameAuthors: t('article.fromSameAuthors'),
    footnotes: t('article.footnotes'),
    minRead: t('article.minRead', { count: article.readingTime }),
    interactiveContent: t('interactiveContent'),
    discussion: {
      comments: {
        one: t.raw('article.comments.one') as string,
        other: t.raw('article.comments.other') as string,
      },
      discussion: t('article.discussion'),
      joinDiscussion: t('article.joinDiscussion'),
      noDiscussion: t('article.noDiscussion'),
      readFullArticle: t('article.readFullArticle'),
      startDiscussion: t('article.startDiscussion'),
      viewFullDiscussion: t('article.viewFullDiscussion'),
    },
  }
  const articlePath = ROUTES.mediaArticle(article.slug)
  const canonicalUrl = absoluteUrl(articlePath, locale)
  const parentCrumbs = [
    { name: t('breadcrumbs.media'), path: ROUTES.media },
    { name: t('breadcrumbs.articles'), path: ROUTES.articles },
  ]

  return (
    <>
      <JsonLd
        data={createArticleJsonLd({
          path: articlePath,
          headline: article.title,
          description: article.summary,
          image: getSocialImage(article)?.url,
          datePublished: article.publishedAt,
          dateModified: article.modifiedAt,
          authors: article.authors.map((author) => author.name),
          keywords: article.tags.map((tag) => tag.name),
          readingTimeMinutes: article.readingTime,
        })}
      />
      <JsonLd
        data={createBreadcrumbListJsonLd(
          [...parentCrumbs, { name: article.title, path: articlePath }],
          locale
        )}
      />
      <ArticleDetailPage
        article={article}
        breadcrumbs={parentCrumbs}
        copy={copy}
        canonicalUrl={canonicalUrl}
        hideDuplicateHero={pressPreviewSlugs.includes(article.slug)}
        resolveImages={withLocalMediaImages}
      />
    </>
  )
}
