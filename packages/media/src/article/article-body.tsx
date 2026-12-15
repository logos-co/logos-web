import { MediaRichContent } from '../components/media-rich-content'
import { TweetEnhancement } from '../components/tweet-enhancement'
import type { BlogArticleDetail } from '../content'

interface ArticleBodyProps {
  article: BlogArticleDetail
  interactiveContentLabel: string
}

function contentBlocks(article: BlogArticleDetail) {
  return (
    article.content?.filter(
      (block) =>
        block.labels.length === 0 ||
        block.labels.includes('embed') ||
        (block.labels.includes('subtitle') && block.order > 5)
    ) ?? []
  )
}

export function ArticleBody({
  article,
  interactiveContentLabel,
}: ArticleBodyProps) {
  return (
    <>
      <MediaRichContent
        bodyHtml={article.bodyHtml}
        blocks={article.blocks}
        content={contentBlocks(article)}
        interactiveContentLabel={interactiveContentLabel}
      />
      {article.bodyHtml?.includes('class="twitter-tweet"') ? (
        <TweetEnhancement slug={article.slug} />
      ) : null}
    </>
  )
}
