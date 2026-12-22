export interface BlogDiscussionPost {
  id: string
  avatarUrl: string
  createdAt: string
  displayName: string
  html: string
}

export interface BlogDiscussion {
  id: number
  posts: BlogDiscussionPost[]
  postsCount: number
  slug: string
  title: string
  url: string
}

export interface BlogTag {
  id: string
  name: string
}

export interface BlogAuthor {
  id: string
  name: string
}

export interface BlogImage {
  url: string
  alt: string
  width: number
  height: number
  caption?: string
  /** Responsive local variants, filled in by lib/media-images at render. */
  srcSet?: string
}

export interface BlogTocItem {
  level: number
  tag: string
  href: string
  title: string
  blockIndex: number
}

export interface BlogFootnote {
  id: string
  index: number
  refId: string
  refValue: string
  valueHTML: string
  valueText: string
}

export interface BlogTextBlock {
  type: 'text'
  id?: string
  order: number
  tagName: string
  html: string
  text: string
  labels: string[]
  classNames?: string[]
  footnotes?: BlogFootnote[]
  embed?: {
    src: string
    html: string
  }
}

export interface BlogImageBlock extends BlogImage {
  type: 'image'
  order: number
  labels: string[]
  footnotes?: BlogFootnote[]
}

export type BlogContentBlock = BlogTextBlock | BlogImageBlock

export interface BlogDynamicRichTextBlock {
  type: 'rich-text'
  body: string
}

export interface BlogDynamicCodeBlock {
  type: 'code-block'
  language?: string
  code: string
  highlightedHtml?: string
}

export interface BlogDynamicInteractiveEmbedBlock {
  type: 'interactive-embed'
  title?: string
  fullHtml?: string
  html: string
  css?: string
  js?: string
  height?: number
}

export type BlogDynamicBlock =
  | BlogDynamicRichTextBlock
  | BlogDynamicCodeBlock
  | BlogDynamicInteractiveEmbedBlock

export interface BlogPostMeta {
  id: string
  uuid?: string
  slug: string
  title: string
  subtitle?: string
  summary: string
  summaryHtml?: string
  mediaAnchorPrefix?: string
  publishedAt: string | null
  modifiedAt: string | null
  createdAt: string | null
  tags: BlogTag[]
  authors: BlogAuthor[]
  coverImage: BlogImage | null
  ogImage?: BlogImage | null
  isDraft?: boolean
  discourseTopicId?: number
}

export interface BlogArticleDetail extends BlogPostMeta {
  type: 'article'
  readingTime: number
  toc: BlogTocItem[]
  footnotes: BlogFootnote[]
  bodyHtml?: string
  markdownBody?: string
  content?: BlogContentBlock[]
  blocks?: BlogDynamicBlock[]
  relatedArticles: BlogPostMeta[]
  articlesFromSameAuthors: BlogPostMeta[]
  discussion?: BlogDiscussion
}

export interface BlogPodcastShow {
  id: string
  slug: string
  title: string
  description: string
  descriptionText?: string
  logo: BlogImage | null
  hosts: BlogAuthor[]
}

export interface BlogPodcastChannel {
  name: string
  url: string
  data?: {
    duration?: number
    audioFileUrl?: string
  }
}

export interface BlogPodcastDetail extends BlogPostMeta {
  type: 'podcast'
  description: string
  episodeNumber?: number
  showSlug: string
  show?: BlogPodcastShow
  channels: BlogPodcastChannel[]
  credits: BlogContentBlock[]
  creditsHtml?: string
  transcription: Array<{
    html: string
    start?: number
    end?: number
    speaker?: string
  }>
  content?: BlogContentBlock[]
  bodyHtml?: string
  markdownBody?: string
  blocks?: BlogDynamicBlock[]
  relatedEpisodes: BlogPodcastDetail[]
  footnotes: BlogFootnote[]
}
