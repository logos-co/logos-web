import type { BlogArticleDetail } from '../content'
import type { MediaBreadcrumbItem, MediaCountCopy } from '../types'

export interface ArticleDiscussionCopy {
  comments: MediaCountCopy
  discussion: string
  joinDiscussion: string
  noDiscussion: string
  readFullArticle: string
  startDiscussion: string
  viewFullDiscussion: string
}

export interface ArticleDetailCopy {
  breadcrumb: string
  contents: string
  share: string
  copied: string
  relatedArticles: string
  fromSameAuthors: string
  footnotes: string
  minRead: string
  interactiveContent: string
  discussion: ArticleDiscussionCopy
}

export interface ArticleDetailSectionProps {
  article: BlogArticleDetail
  copy: ArticleDetailCopy
}

export interface ArticleBreadcrumbProps {
  /** Parent sections shown above the title. */
  breadcrumbs: ReadonlyArray<MediaBreadcrumbItem>
}
