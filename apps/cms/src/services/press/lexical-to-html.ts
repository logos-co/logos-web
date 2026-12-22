import {
  PRESS_BLOCKS,
  TEXT_FORMAT,
  fieldsOf,
  isLexicalValue,
  walkNodes,
  type LexicalNode,
  type LexicalValue,
} from './lexical-nodes'

export interface PressMediaFile {
  publicPath: string
  alt: string
  width: number
  height: number
}

export type PressMediaLookup = ReadonlyMap<string, PressMediaFile>

interface Footnote {
  id: string
  index: number
  html: string
}

interface Context {
  media: PressMediaLookup
  footnotes: Footnote[]
}

export const escapeHtmlText = (value: string): string =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('\u00a0', '&nbsp;')

export const escapeHtmlAttribute = (value: string): string =>
  escapeHtmlText(value).replaceAll('"', '&quot;')

const FORMAT_TAGS: ReadonlyArray<[number, string]> = [
  [TEXT_FORMAT.code, 'code'],
  [TEXT_FORMAT.bold, 'strong'],
  [TEXT_FORMAT.italic, 'i'],
  [TEXT_FORMAT.underline, 'u'],
  [TEXT_FORMAT.strikethrough, 's'],
  [TEXT_FORMAT.subscript, 'sub'],
  [TEXT_FORMAT.superscript, 'sup'],
]

export const mediaKey = (value: unknown): string | null => {
  if (typeof value === 'string' || typeof value === 'number')
    return String(value)
  if (typeof value === 'object' && value !== null && 'id' in value) {
    const id = (value as { id: unknown }).id
    if (typeof id === 'string' || typeof id === 'number') return String(id)
  }
  return null
}

export const collectUploadIds = (values: readonly unknown[]): string[] => {
  const ids = new Set<string>()
  for (const value of values) {
    if (!isLexicalValue(value)) continue
    walkNodes(value.root, (node) => {
      if (node.type !== 'upload') return
      const key = mediaKey(node.value)
      if (key) ids.add(key)
    })
  }
  return [...ids]
}

const stringField = (fields: Record<string, unknown>, name: string): string => {
  const value = fields[name]
  return typeof value === 'string' ? value : ''
}

const text = (node: LexicalNode): string => {
  const value = typeof node.text === 'string' ? node.text : ''
  const format = typeof node.format === 'number' ? node.format : 0
  let html = escapeHtmlText(value)
  for (const [bit, tag] of [...FORMAT_TAGS].reverse()) {
    if (format & bit) html = `<${tag}>${html}</${tag}>`
  }
  return html
}

const inline = (nodes: readonly LexicalNode[], context: Context): string =>
  nodes.map((node) => inlineNode(node, context)).join('')

const footnote = (node: LexicalNode, context: Context): string => {
  const fields = fieldsOf(node)
  const id =
    stringField(fields, 'footnoteId') ||
    stringField(fields, 'id') ||
    String(context.footnotes.length + 1)
  const index = context.footnotes.length + 1
  const note = isLexicalValue(fields.note)
    ? noteHtml(fields.note, context.media)
    : ''
  context.footnotes.push({ id, index, html: note })
  return `<sup class="footnote" data-id="${escapeHtmlAttribute(id)}" data-index="${index}" data-content="${escapeHtmlAttribute(note)}">[${index}]</sup>`
}

const inlineNode = (node: LexicalNode, context: Context): string => {
  switch (node.type) {
    case 'text':
      return text(node)
    case 'linebreak':
      return '<br>'
    case 'tab':
      return '\t'
    case 'link':
    case 'autolink': {
      const fields = fieldsOf(node)
      const url = escapeHtmlAttribute(stringField(fields, 'url'))
      const target =
        fields.newTab === true
          ? ' target="_blank" rel="noopener noreferrer"'
          : ''
      return `<a href="${url}"${target}>${inline(node.children ?? [], context)}</a>`
    }
    case 'inlineBlock':
      return fieldsOf(node).blockType === PRESS_BLOCKS.footnote
        ? footnote(node, context)
        : ''
    default:
      return inline(node.children ?? [], context)
  }
}

const indentStyle = (node: LexicalNode): string =>
  typeof node.indent === 'number' && node.indent > 0
    ? ` style="padding-inline-start:${node.indent * 40}px;"`
    : ''

const listHtml = (node: LexicalNode, context: Context): string => {
  const ordered = node.listType === 'number'
  const tag = ordered ? 'ol' : 'ul'
  const start =
    ordered && typeof node.start === 'number' && node.start !== 1
      ? ` start="${node.start}"`
      : ''
  const items: string[] = []
  for (const item of node.children ?? []) {
    const children = item.children ?? []
    const nested =
      children.length > 0 && children.every((child) => child.type === 'list')
    if (nested && items.length > 0) {
      const last = items.pop()!
      items.push(
        last.slice(0, -'</li>'.length) +
          children.map((child) => listHtml(child, context)).join('') +
          '</li>'
      )
      continue
    }
    items.push(
      `<li>${children
        .map((child) =>
          child.type === 'list'
            ? listHtml(child, context)
            : inlineNode(child, context)
        )
        .join('')}</li>`
    )
  }
  return `<${tag}${start}>${items.join('')}</${tag}>`
}

const cellHtml = (cell: LexicalNode, context: Context): string => {
  const tag =
    typeof cell.headerState === 'number' && cell.headerState > 0 ? 'th' : 'td'
  const colSpan =
    typeof cell.colSpan === 'number' && cell.colSpan > 1
      ? ` colspan="${cell.colSpan}"`
      : ''
  const rowSpan =
    typeof cell.rowSpan === 'number' && cell.rowSpan > 1
      ? ` rowspan="${cell.rowSpan}"`
      : ''
  const children = cell.children ?? []
  const content =
    children.length === 1 && children[0]!.type === 'paragraph'
      ? inline(children[0]!.children ?? [], context)
      : blocks(children, context)
  return `<${tag}${colSpan}${rowSpan}>${content}</${tag}>`
}

const isHeaderRow = (row: LexicalNode): boolean =>
  (row.children ?? []).length > 0 &&
  (row.children ?? []).every(
    (cell) =>
      typeof cell.headerState === 'number' && (cell.headerState & 1) === 1
  )

const tableHtml = (node: LexicalNode, context: Context): string => {
  const rows = node.children ?? []
  const headCount = rows.findIndex((row) => !isHeaderRow(row))
  const split = headCount === -1 ? rows.length : headCount
  const row = (r: LexicalNode) =>
    `<tr>${(r.children ?? []).map((cell) => cellHtml(cell, context)).join('')}</tr>`
  const head =
    split > 0 ? `<thead>${rows.slice(0, split).map(row).join('')}</thead>` : ''
  const body =
    split < rows.length
      ? `<tbody>${rows.slice(split).map(row).join('')}</tbody>`
      : ''
  return `<figure class="table"><table>${head}${body}</table></figure>`
}

const uploadHtml = (node: LexicalNode, context: Context): string => {
  const key = mediaKey(node.value)
  const file = key ? context.media.get(key) : undefined
  if (!file) throw new Error(`press body references unknown media ${key}`)
  const alt = fieldsOf(node).alt
  const altText = typeof alt === 'string' && alt.length > 0 ? alt : file.alt
  return `<figure class="image"><img style="aspect-ratio:${file.width}/${file.height};" src="${escapeHtmlAttribute(file.publicPath)}" alt="${escapeHtmlAttribute(altText)}" width="${file.width}" height="${file.height}"></figure>`
}

const blockHtml = (node: LexicalNode): string => {
  const fields = fieldsOf(node)
  if (fields.blockType === PRESS_BLOCKS.code) {
    const language = stringField(fields, 'language') || 'plaintext'
    return `<pre><code class="language-${escapeHtmlAttribute(language)}">${escapeHtmlText(stringField(fields, 'code'))}</code></pre>`
  }
  if (fields.blockType === PRESS_BLOCKS.video) {
    return `<figure class="media"><oembed url="${escapeHtmlAttribute(stringField(fields, 'url'))}"></oembed></figure>`
  }
  return ''
}

const blockNodeHtml = (node: LexicalNode, context: Context): string => {
  const children = node.children ?? []
  switch (node.type) {
    case 'paragraph':
      return `<p${indentStyle(node)}>${inline(children, context)}</p>`
    case 'heading': {
      const tag = typeof node.tag === 'string' ? node.tag : 'h2'
      return `<${tag}${indentStyle(node)}>${inline(children, context)}</${tag}>`
    }
    case 'quote':
      return `<blockquote><p>${inline(children, context)}</p></blockquote>`
    case 'list':
      return listHtml(node, context)
    case 'horizontalrule':
      return '<hr>'
    case 'upload':
      return uploadHtml(node, context)
    case 'block':
      return blockHtml(node)
    case 'table':
      return tableHtml(node, context)
    default:
      return inline([node], context)
  }
}

const blocks = (nodes: readonly LexicalNode[], context: Context): string =>
  nodes.map((node) => blockNodeHtml(node, context)).join('')

const footnotesSection = (footnotes: readonly Footnote[]): string =>
  footnotes.length === 0
    ? ''
    : `<section class="footnotes-container">${footnotes
        .map(
          (note) =>
            `<div class="footnote-editor" data-id="${escapeHtmlAttribute(note.id)}" data-index="${note.index}" data-content="${escapeHtmlAttribute(note.html)}">${note.html}</div>`
        )
        .join('')}</section>`

const noteHtml = (value: LexicalValue, media: PressMediaLookup): string => {
  const context: Context = { media, footnotes: [] }
  const children = value.root.children ?? []
  return children.length === 1 && children[0]!.type === 'paragraph'
    ? inline(children[0]!.children ?? [], context)
    : blocks(children, context)
}

const trimEmptyParagraphs = (nodes: readonly LexicalNode[]): LexicalNode[] => {
  const isEmpty = (node: LexicalNode) =>
    node.type === 'paragraph' && (node.children ?? []).length === 0
  let start = 0
  let end = nodes.length
  while (start < end && isEmpty(nodes[start]!)) start++
  while (end > start && isEmpty(nodes[end - 1]!)) end--
  return nodes.slice(start, end)
}

export const lexicalToHtml = (
  value: unknown,
  media: PressMediaLookup = new Map()
): string => {
  if (!isLexicalValue(value)) return ''
  const context: Context = { media, footnotes: [] }
  return [
    ...trimEmptyParagraphs(value.root.children ?? []).map((node) =>
      blockNodeHtml(node, context)
    ),
    footnotesSection(context.footnotes),
  ]
    .filter((html) => html !== '')
    .join('\n')
}

export const lexicalToInlineHtml = (
  value: unknown,
  media: PressMediaLookup = new Map()
): string => (isLexicalValue(value) ? noteHtml(value, media) : '')
