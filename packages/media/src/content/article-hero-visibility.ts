import { stripBlogHtml } from './media-text'
import type { BlogArticleDetail } from './types'

export interface ArticleHeroVisibility {
  showCover: boolean
  showSummary: boolean
}

export function articleHeroVisibility(
  article: Pick<
    BlogArticleDetail,
    'slug' | 'bodyHtml' | 'summary' | 'coverImage'
  >,
  hideDuplicates: boolean
): ArticleHeroVisibility {
  const body = article.bodyHtml ?? ''
  if (!hideDuplicates || !body) return { showCover: true, showSummary: true }

  const sources = [...body.matchAll(/<img\b[^>]*\bsrc=["']([^"']+)["']/gi)]
  const paragraphs = [...body.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)]
  const normalise = (value: string) =>
    stripBlogHtml(value.replace(/<[^>]*>/g, ''))
      .replace(/\s+/g, ' ')
      .trim()
  return {
    showCover: !sources.some((match) => match[1] === article.coverImage?.url),
    showSummary: !paragraphs.some(
      (match) => normalise(match[1]) === normalise(article.summary)
    ),
  }
}
