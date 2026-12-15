import type { MediaHtmlTree } from './media-html-anchors'
import { normaliseYoutubeFrameUrl, youtubeVideoId } from './media-embed'

type HtmlNode = MediaHtmlTree['children'][number]
type HtmlElement = Extract<HtmlNode, { type: 'element' }>
type HtmlChild = HtmlElement['children'][number]

const logosDiscordInvite = 'https://discord.gg/z4nHdb858t'
const retiredDiscordInvite =
  /https?:\/\/(?:discord\.com\/invite|discord\.gg)\/logosnetwork(?![\w-])/gi

export function replaceRetiredDiscordInvites(text: string): string {
  return text.replace(retiredDiscordInvite, logosDiscordInvite)
}

const unavailableVideos = new Set(['BUYzSmIPvnk', 'PtzjQNtDfWQ', 'IMZRFVQ9Ysg'])
const documentReplacements = new Map([
  [
    'https://moodle.epfl.ch/pluginfile.php/2327928/mod_resource/content/2/Kademlia.pdf',
    'https://pdos.csail.mit.edu/~petar/papers/maymounkov-kademlia-lncs.pdf',
  ],
  [
    'https://thedocs.worldbank.org/en/doc/691801464199875908-0050022016/original/Chapter5Evidenceontheimpactofpoliticalengagement.pdf',
    'https://documents1.worldbank.org/curated/en/268021467831470443/pdf/106337-revised-PUBLCI-Making-Politics-Work-for-Development.pdf',
  ],
  [
    'https://pubdocs.worldbank.org/en/691801464199875908/Chapter-Five-Evidence-on-Impact-of-Political-Engagement.pdf',
    'https://documents1.worldbank.org/curated/en/268021467831470443/pdf/106337-revised-PUBLCI-Making-Politics-Work-for-Development.pdf',
  ],
])

function classes(node: HtmlElement): string[] {
  const value = node.properties.className
  return Array.isArray(value) ? value.map(String) : []
}

function repairHref(
  href: string,
  migratedWakuSlugs: ReadonlySet<string>
): string | null {
  let url: URL
  try {
    url = new URL(href)
  } catch {
    return href
  }
  const path = url.pathname.replace(/\/$/, '')
  if (
    (url.hostname === 'discord.com' && path === '/invite/logosnetwork') ||
    (url.hostname === 'discord.gg' && path === '/logosnetwork')
  ) {
    return logosDiscordInvite
  }
  const replacement = documentReplacements.get(url.origin + url.pathname)
  if (replacement) return replacement + url.hash

  const videoId = youtubeVideoId(href)
  if (
    videoId === 'IMZRFVQ9Ysg' &&
    url.searchParams.get('list') === 'PLZe53tXAogqNwlw1sCvO8JyLDJn_g0I52'
  ) {
    return 'https://www.youtube.com/playlist?list=PLZe53tXAogqNwlw1sCvO8JyLDJn_g0I52'
  }
  if (videoId && unavailableVideos.has(videoId)) return null
  if (url.hostname !== 'blog.waku.org') return href
  const original = url.pathname.replace(/^\/+|\/+$/g, '')
  if (!original) return '/media/articles'
  const slug = original.replace(/^\d{4}-\d{2}-\d{2}-/, '')
  if (migratedWakuSlugs.has(slug)) {
    return `/media/article/${slug}${url.search}${url.hash}`
  }
  return null
}

function rewrite(
  node: HtmlChild,
  migratedWakuSlugs: ReadonlySet<string>,
  insideTableWrapper = false
): HtmlChild[] {
  if (node.type === 'text') {
    return [{ ...node, value: replaceRetiredDiscordInvites(node.value) }]
  }
  if (node.type !== 'element') return [node]
  if (
    node.tagName === 'iframe' &&
    typeof node.properties.src === 'string' &&
    normaliseYoutubeFrameUrl(node.properties.src) &&
    unavailableVideos.has(
      new URL(node.properties.src).pathname.split('/').at(-1) ?? ''
    )
  )
    return []

  const names = classes(node)
  const tableWrapper =
    names.includes('media-detail-table') ||
    (node.tagName === 'figure' && names.includes('table'))
  const children = node.children.flatMap((child) =>
    rewrite(child, migratedWakuSlugs, tableWrapper)
  )
  if (node.tagName === 'a' && typeof node.properties.href === 'string') {
    const href = repairHref(node.properties.href, migratedWakuSlugs)
    if (href === null) {
      return node.properties.id
        ? [
            {
              type: 'element',
              tagName: 'span',
              properties: { id: node.properties.id },
              children,
            },
          ]
        : children
    }
    return [
      {
        ...node,
        properties: {
          ...node.properties,
          href,
          ...(href.startsWith('/') && !href.startsWith('/cms/uploads/')
            ? { target: undefined, rel: undefined }
            : {}),
        },
        children,
      },
    ]
  }

  const emptyMediaWrapper =
    ['div', 'figure'].includes(node.tagName) &&
    names.some((name) =>
      [
        'media',
        'media-detail-video-frame',
        'media-detail-video-aspect',
      ].includes(name)
    )
  if (
    emptyMediaWrapper &&
    children.every((child) => child.type === 'text' && !child.value.trim())
  )
    return []
  const result: HtmlElement = { ...node, children }
  if (node.tagName === 'table' && !insideTableWrapper) {
    return [
      {
        type: 'element',
        tagName: 'div',
        properties: { className: ['media-detail-table'] },
        children: [result],
      },
    ]
  }
  return [result]
}

export function rehypeMediaContentRepairs(
  migratedWakuSlugs: ReadonlySet<string>
) {
  return (tree: MediaHtmlTree): MediaHtmlTree => ({
    ...tree,
    children: tree.children.flatMap<HtmlNode>((node) =>
      node.type === 'doctype' ? [node] : rewrite(node, migratedWakuSlugs)
    ),
  })
}
