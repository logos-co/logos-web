import type { ArticleDetailCopy, PodcastDetailCopy } from '@repo/media'

import messages from '../../../../web/messages/en.json'

const { mediaDetail } = messages
const { article, breadcrumbs, podcast } = mediaDetail

export interface PressPreviewCopy {
  article: ArticleDetailCopy
  podcast: PodcastDetailCopy
  breadcrumbs: typeof breadcrumbs
}

export const pressPreviewCopy: PressPreviewCopy = {
  breadcrumbs,
  article: {
    breadcrumb: breadcrumbs.label,
    contents: article.contents,
    share: article.share,
    copied: article.copied,
    relatedArticles: article.relatedArticles,
    fromSameAuthors: article.fromSameAuthors,
    footnotes: article.footnotes,
    minRead: article.minRead,
    interactiveContent: mediaDetail.interactiveContent,
    discussion: {
      comments: article.comments,
      discussion: article.discussion,
      joinDiscussion: article.joinDiscussion,
      noDiscussion: article.noDiscussion,
      readFullArticle: article.readFullArticle,
      startDiscussion: article.startDiscussion,
      viewFullDiscussion: article.viewFullDiscussion,
    },
  },
  podcast: {
    breadcrumb: breadcrumbs.label,
    interactiveContent: mediaDetail.interactiveContent,
    ...podcast,
  },
}
