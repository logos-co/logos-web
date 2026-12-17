import type { MediaHtmlTree } from './media-html-anchors'

type HtmlNode = MediaHtmlTree['children'][number]
type HtmlElement = Extract<HtmlNode, { type: 'element' }>
type HtmlChild = HtmlElement['children'][number]

const MEDIA_WRAPPERS = [
  'media',
  'media-detail-video-frame',
  'media-detail-video-aspect',
]

function classes(node: HtmlElement): string[] {
  const value = node.properties.className
  return Array.isArray(value) ? value.map(String) : []
}

function restructure(node: HtmlChild, insideTableWrapper = false): HtmlChild[] {
  if (node.type !== 'element') return [node]

  const names = classes(node)
  const tableWrapper =
    names.includes('media-detail-table') ||
    (node.tagName === 'figure' && names.includes('table'))
  const children = node.children.flatMap((child) =>
    restructure(child, tableWrapper)
  )

  const emptyMediaWrapper =
    ['div', 'figure'].includes(node.tagName) &&
    names.some((name) => MEDIA_WRAPPERS.includes(name)) &&
    children.every((child) => child.type === 'text' && !child.value.trim())
  if (emptyMediaWrapper) return []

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

/** Wraps bare tables so they scroll, and drops media wrappers left empty by sanitising. */
export function rehypeMediaHtmlStructure() {
  return (tree: MediaHtmlTree): MediaHtmlTree => ({
    ...tree,
    children: tree.children.flatMap<HtmlNode>((node) =>
      node.type === 'doctype' ? [node] : restructure(node)
    ),
  })
}
