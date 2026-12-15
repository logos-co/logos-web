import { rehype } from 'rehype'

const BLOCK_TAGS = new Set([
  'address',
  'article',
  'aside',
  'blockquote',
  'details',
  'div',
  'dl',
  'figure',
  'footer',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'header',
  'hr',
  'ol',
  'p',
  'pre',
  'section',
  'table',
  'ul',
])

const parser = rehype().data('settings', { fragment: true })

type Root = ReturnType<typeof parser.parse>
type RootContent = Root['children'][number]
type Element = Extract<RootContent, { type: 'element' }>
type Node = Root | RootContent

const isBlock = (node: RootContent | undefined): node is Element =>
  node?.type === 'element' && BLOCK_TAGS.has(node.tagName)

const isWhitespace = (node: RootContent): boolean =>
  node.type === 'text' && node.value.trim() === ''

const withoutPositions = <T extends Node>(node: T): T => {
  const { position: _position, ...rest } = node
  if ('children' in rest)
    return {
      ...rest,
      children: (rest.children as RootContent[]).map(withoutPositions),
    } as T
  return rest as T
}

export const blockBoundaryInsensitiveHtml = (html: string): string => {
  const tree = parser.parse(html)
  const children = tree.children.filter(
    (node, index, all) =>
      !(
        isWhitespace(node) &&
        (index === 0 || isBlock(all[index - 1])) &&
        (index === all.length - 1 || isBlock(all[index + 1]))
      )
  )
  return parser.stringify(withoutPositions({ ...tree, children }))
}

export const splitTopLevelBlocks = (html: string): string => {
  const tree = parser.parse(html)
  const offsets: number[] = []
  tree.children.forEach((node, index) => {
    const previous = tree.children[index - 1]
    const end = previous?.position?.end.offset
    if (
      isBlock(previous) &&
      isBlock(node) &&
      end !== undefined &&
      end === node.position?.start.offset
    )
      offsets.push(end)
  })
  const parts: string[] = []
  let start = 0
  for (const offset of offsets) {
    parts.push(html.slice(start, offset))
    start = offset
  }
  parts.push(html.slice(start))
  const split = parts.join('\n')
  if (
    parts.join('') !== html ||
    blockBoundaryInsensitiveHtml(split) !== blockBoundaryInsensitiveHtml(html)
  )
    throw new Error('Splitting the HTML into blocks would change its markup')
  return split
}

export const toHtmlFile = (html: string): string => {
  const split = splitTopLevelBlocks(html)
  return split.endsWith('\n') ? split : `${split}\n`
}
