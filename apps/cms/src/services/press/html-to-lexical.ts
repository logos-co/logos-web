import { validateUrl } from '@payloadcms/richtext-lexical'
import { parseFragment, type DefaultTreeAdapterMap } from 'parse5'

import {
  HEADER_STATE,
  PRESS_BLOCKS,
  PRESS_CODE_LANGUAGES,
  TEXT_FORMAT,
  blockNode,
  headingNode,
  horizontalRuleNode,
  inlineBlockNode,
  lineBreakNode,
  linkNode,
  listItemNode,
  listNode,
  paragraphNode,
  quoteNode,
  rootValue,
  tableCellNode,
  tableNode,
  tableRowNode,
  textNode,
  uploadNode,
  type LexicalNode,
  type LexicalValue,
} from './lexical-nodes'
import type { PressMediaFile } from './lexical-to-html'

type ChildNode = DefaultTreeAdapterMap['childNode']
type Element = DefaultTreeAdapterMap['element']

export interface PressUploadRef extends PressMediaFile {
  id: string | number
}

export type PressUploadLookup = ReadonlyMap<string, PressUploadRef>

export interface ImportedHtml {
  value: LexicalValue
  unsupported: string[]
}

interface Context {
  uploads: PressUploadLookup
  unsupported: Set<string>
  headingIds: Set<string>
  footnoteIds: string[]
}

const HEADINGS = new Set(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'])
const LISTS = new Set(['ul', 'ol'])
const YOUTUBE_URL =
  /^https:\/\/(?:www\.)?(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)[\w-]{11}/

const INLINE_FORMATS: Readonly<Record<string, number>> = {
  strong: TEXT_FORMAT.bold,
  b: TEXT_FORMAT.bold,
  i: TEXT_FORMAT.italic,
  em: TEXT_FORMAT.italic,
  u: TEXT_FORMAT.underline,
  s: TEXT_FORMAT.strikethrough,
  del: TEXT_FORMAT.strikethrough,
  strike: TEXT_FORMAT.strikethrough,
  code: TEXT_FORMAT.code,
  sub: TEXT_FORMAT.subscript,
  sup: TEXT_FORMAT.superscript,
}

const isElement = (node: ChildNode): node is Element => 'tagName' in node

const isText = (node: ChildNode): node is DefaultTreeAdapterMap['textNode'] =>
  node.nodeName === '#text'

const attr = (element: Element, name: string): string | undefined =>
  element.attrs.find((entry) => entry.name === name)?.value

const flag = (context: Context, label: string) => {
  context.unsupported.add(label)
}

const checkAttrs = (
  element: Element,
  context: Context,
  allowed: readonly string[]
) => {
  for (const { name } of element.attrs) {
    if (!allowed.includes(name)) flag(context, `<${element.tagName} ${name}>`)
  }
}

const textContent = (node: ChildNode): string =>
  isText(node)
    ? node.value
    : isElement(node)
      ? node.childNodes.map(textContent).join('')
      : ''

const isBlank = (node: ChildNode): boolean =>
  (isText(node) && node.value.trim() === '') || node.nodeName === '#comment'

const significant = (nodes: readonly ChildNode[]): ChildNode[] =>
  nodes.filter((node) => !isBlank(node))

const slugifyText = (value: string): string =>
  value
    .normalize('NFKD')
    .toLowerCase()
    .replace(/&[a-z0-9#]+;/gi, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'section'

const uniqueSlug = (base: string, used: Set<string>): string => {
  let slug = base
  for (let index = 2; used.has(slug); index++) slug = `${base}-${index}`
  used.add(slug)
  return slug
}

const footnote = (element: Element, context: Context): LexicalNode | null => {
  const id = attr(element, 'data-id')
  const index = attr(element, 'data-index')
  const content = attr(element, 'data-content')
  if (!id || !index || content === undefined) return null
  checkAttrs(element, context, [
    'class',
    'data-id',
    'data-index',
    'data-content',
  ])
  context.footnoteIds.push(id)
  if (
    Number(index) !== context.footnoteIds.length ||
    textContent(element) !== `[${index}]`
  )
    flag(context, 'footnote numbering')
  const note = blocksFrom(parseFragment(content).childNodes, context)
  if (note.some((node) => node.type !== 'paragraph'))
    flag(context, 'footnote with more than text')
  return inlineBlockNode(PRESS_BLOCKS.footnote, {
    footnoteId: id,
    note: rootValue(note.length > 0 ? note : [paragraphNode([])]),
  })
}

const inlineFrom = (
  nodes: readonly ChildNode[],
  format: number,
  context: Context
): LexicalNode[] => nodes.flatMap((node) => inlineNode(node, format, context))

const inlineNode = (
  node: ChildNode,
  format: number,
  context: Context
): LexicalNode[] => {
  if (isText(node)) return node.value ? [textNode(node.value, format)] : []
  if (!isElement(node)) return []
  const tag = node.tagName
  if (tag === 'br') {
    checkAttrs(node, context, [])
    return [lineBreakNode()]
  }
  if (tag === 'sup' && attr(node, 'class') === 'footnote') {
    const note = footnote(node, context)
    if (note) return [note]
  }
  if (tag in INLINE_FORMATS) {
    checkAttrs(node, context, [])
    return inlineFrom(node.childNodes, format | INLINE_FORMATS[tag]!, context)
  }
  if (tag === 'a') {
    const href = attr(node, 'href')?.trim()
    checkAttrs(node, context, ['href', 'target', 'rel'])
    const target = attr(node, 'target')
    if (target !== undefined && target !== '_blank') flag(context, '<a target>')
    const children = inlineFrom(node.childNodes, format, context)
    if (!href) {
      flag(context, '<a> without href')
      return children
    }
    if (!validateUrl(href)) {
      flag(context, '<a> with an invalid href')
      return children
    }
    return [linkNode(href, target === '_blank', children)]
  }
  if (tag === 'span') {
    checkAttrs(node, context, [])
    return inlineFrom(node.childNodes, format, context)
  }
  flag(context, `<${tag}>`)
  return inlineFrom(node.childNodes, format, context)
}

const indentFrom = (element: Element, context: Context): number => {
  const style = attr(element, 'style')
  if (style === undefined) return 0
  const match = /^padding-inline-start:(\d+)px;?$/.exec(style.trim())
  if (match && Number(match[1]) % 40 === 0) return Number(match[1]) / 40
  flag(context, `<${element.tagName} style>`)
  return 0
}

const paragraph = (element: Element, context: Context): LexicalNode[] => {
  checkAttrs(element, context, ['dir', 'style'])
  const children = significant(element.childNodes)
  const only = children[0]
  if (
    children.length === 1 &&
    only &&
    isElement(only) &&
    only.tagName === 'img'
  )
    return image(only, context)
  return [
    paragraphNode(
      inlineFrom(element.childNodes, 0, context),
      indentFrom(element, context)
    ),
  ]
}

const heading = (element: Element, context: Context): LexicalNode => {
  checkAttrs(element, context, ['id', 'style'])
  const expected = uniqueSlug(
    slugifyText(textContent(element)),
    context.headingIds
  )
  const id = attr(element, 'id')
  if (id !== undefined && id !== expected)
    flag(context, `<${element.tagName} id>`)
  return headingNode(
    element.tagName,
    inlineFrom(element.childNodes, 0, context),
    indentFrom(element, context)
  )
}

const quote = (element: Element, context: Context): LexicalNode => {
  checkAttrs(element, context, [])
  const children = significant(element.childNodes)
  const paragraphs = children.filter(
    (node) => isElement(node) && node.tagName === 'p'
  )
  if (paragraphs.length === 0)
    return quoteNode(inlineFrom(element.childNodes, 0, context))
  if (paragraphs.length !== children.length || paragraphs.length > 1)
    flag(context, '<blockquote> with several paragraphs')
  const inline = paragraphs.flatMap((node, index) => [
    ...(index > 0 ? [lineBreakNode(), lineBreakNode()] : []),
    ...inlineFrom((node as Element).childNodes, 0, context),
  ])
  return quoteNode(inline)
}

const list = (element: Element, context: Context): LexicalNode => {
  const ordered = element.tagName === 'ol'
  checkAttrs(element, context, ordered ? ['start'] : [])
  const start = ordered ? Number(attr(element, 'start') ?? 1) || 1 : 1
  const items: LexicalNode[] = []
  for (const child of significant(element.childNodes)) {
    if (!isElement(child) || child.tagName !== 'li') {
      flag(context, `<${element.tagName}> child`)
      continue
    }
    checkAttrs(child, context, [])
    let inline: LexicalNode[] = []
    let paragraphs = 0
    const flush = () => {
      if (inline.length > 0)
        items.push(listItemNode(inline, start + items.length))
      inline = []
    }
    for (const node of child.childNodes) {
      if (isElement(node) && LISTS.has(node.tagName)) {
        flush()
        items.push(listItemNode([list(node, context)], start + items.length))
      } else if (isElement(node) && node.tagName === 'p') {
        checkAttrs(node, context, [])
        if (paragraphs++ > 0) inline.push(lineBreakNode())
        inline.push(...inlineFrom(node.childNodes, 0, context))
      } else if (!(isBlank(node) && inline.length === 0)) {
        inline.push(...inlineNode(node, 0, context))
      }
    }
    if (paragraphs > 1) flag(context, '<li> with several paragraphs')
    if (inline.length > 0 || items.length === 0) flush()
  }
  return listNode(ordered, items, start)
}

const image = (element: Element, context: Context): LexicalNode[] => {
  checkAttrs(element, context, [
    'src',
    'alt',
    'width',
    'height',
    'style',
    'loading',
  ])
  const style = attr(element, 'style')
  if (style !== undefined && !/^aspect-ratio:\d+\/\d+;?$/.test(style.trim()))
    flag(context, '<img style>')
  const src = attr(element, 'src') ?? ''
  const upload = context.uploads.get(src)
  if (!upload) {
    flag(context, 'image outside the media library')
    return []
  }
  return [uploadNode(upload.id, attr(element, 'alt') ?? '')]
}

const cellChildren = (cell: Element, context: Context): LexicalNode[] => {
  const children = significant(cell.childNodes)
  const isBlock = children.some(
    (node) =>
      isElement(node) && (node.tagName === 'p' || LISTS.has(node.tagName))
  )
  if (!isBlock) return [paragraphNode(inlineFrom(cell.childNodes, 0, context))]
  return blocksFrom(cell.childNodes, context)
}

const table = (element: Element, context: Context): LexicalNode => {
  checkAttrs(element, context, [])
  const rows: LexicalNode[] = []
  const visitRows = (parent: Element, inHead: boolean) => {
    for (const child of significant(parent.childNodes)) {
      if (!isElement(child)) continue
      if (child.tagName === 'thead' || child.tagName === 'tbody') {
        checkAttrs(child, context, [])
        visitRows(child, child.tagName === 'thead')
        continue
      }
      if (child.tagName !== 'tr') {
        flag(context, `<${child.tagName}> in a table`)
        continue
      }
      checkAttrs(child, context, [])
      const cells = significant(child.childNodes)
        .filter(isElement)
        .map((cell, index) => {
          checkAttrs(cell, context, ['colspan', 'rowspan'])
          const headerState =
            cell.tagName !== 'th'
              ? HEADER_STATE.none
              : inHead || index > 0
                ? HEADER_STATE.row
                : HEADER_STATE.column
          return tableCellNode(
            cellChildren(cell, context),
            headerState,
            Number(attr(cell, 'colspan') ?? 1) || 1,
            Number(attr(cell, 'rowspan') ?? 1) || 1
          )
        })
      rows.push(tableRowNode(cells))
    }
  }
  visitRows(element, false)
  return tableNode(rows)
}

const figure = (element: Element, context: Context): LexicalNode[] => {
  const kind = attr(element, 'class')
  checkAttrs(element, context, ['class'])
  const children = significant(element.childNodes).filter(isElement)
  if (kind === 'image') {
    const img = children.find((child) => child.tagName === 'img')
    for (const child of children)
      if (child !== img) flag(context, `<${child.tagName}>`)
    return img ? image(img, context) : []
  }
  if (kind === 'table') {
    const inner = children.find((child) => child.tagName === 'table')
    for (const child of children)
      if (child !== inner) flag(context, `<${child.tagName}>`)
    return inner ? [table(inner, context)] : []
  }
  if (kind === 'media') {
    const embed = children[0]
    const url =
      embed && embed.tagName === 'oembed' ? attr(embed, 'url') : undefined
    if (children.length === 1 && url && YOUTUBE_URL.test(url)) {
      checkAttrs(embed!, context, ['url'])
      return [blockNode(PRESS_BLOCKS.video, { url })]
    }
    flag(context, 'media embed')
    return []
  }
  flag(context, '<figure>')
  return blocksFrom(element.childNodes, context)
}

const codeBlock = (element: Element, context: Context): LexicalNode => {
  checkAttrs(element, context, [])
  const children = significant(element.childNodes)
  const code =
    children.length === 1 &&
    isElement(children[0]!) &&
    children[0].tagName === 'code'
      ? children[0]
      : undefined
  if (code) checkAttrs(code, context, ['class'])
  const className = code ? attr(code, 'class') : undefined
  const language = className?.replace(/^language-/, '') ?? 'plaintext'
  if (!(language in PRESS_CODE_LANGUAGES))
    flag(context, `code language ${language}`)
  return blockNode(PRESS_BLOCKS.code, {
    language: language in PRESS_CODE_LANGUAGES ? language : 'plaintext',
    code: textContent(code ?? element),
  })
}

const footnotesContainer = (element: Element, context: Context) => {
  const entries = significant(element.childNodes)
  const ids = entries.map((node) =>
    isElement(node) && node.tagName === 'div'
      ? attr(node, 'data-id')
      : undefined
  )
  const onlyBlank =
    ids.length === 0 ||
    (context.footnoteIds.length === 0 && textContent(element).trim() === '')
  if (onlyBlank) return
  if (
    ids.length !== context.footnoteIds.length ||
    ids.some((id, index) => id !== context.footnoteIds[index])
  )
    flag(context, 'footnotes list')
}

const blocksFrom = (
  nodes: readonly ChildNode[],
  context: Context
): LexicalNode[] => {
  const out: LexicalNode[] = []
  let loose: ChildNode[] = []
  const flushLoose = () => {
    if (significant(loose).length > 0)
      out.push(paragraphNode(inlineFrom(loose, 0, context)))
    loose = []
  }
  for (const node of nodes) {
    if (!isElement(node)) {
      if (!isBlank(node)) loose.push(node)
      continue
    }
    const tag = node.tagName
    const isBlockTag =
      tag === 'p' ||
      HEADINGS.has(tag) ||
      LISTS.has(tag) ||
      [
        'blockquote',
        'hr',
        'figure',
        'table',
        'pre',
        'img',
        'section',
        'div',
        'details',
        'iframe',
      ].includes(tag)
    if (!isBlockTag) {
      loose.push(node)
      continue
    }
    flushLoose()
    if (tag === 'p') out.push(...paragraph(node, context))
    else if (HEADINGS.has(tag)) out.push(heading(node, context))
    else if (LISTS.has(tag)) out.push(list(node, context))
    else if (tag === 'blockquote') out.push(quote(node, context))
    else if (tag === 'hr') {
      checkAttrs(node, context, [])
      out.push(horizontalRuleNode())
    } else if (tag === 'figure') out.push(...figure(node, context))
    else if (tag === 'table') out.push(table(node, context))
    else if (tag === 'pre') out.push(codeBlock(node, context))
    else if (tag === 'img') out.push(...image(node, context))
    else if (tag === 'section' && attr(node, 'class') === 'footnotes-container')
      footnotesContainer(node, context)
    else {
      flag(context, `<${tag}>`)
      if (tag !== 'iframe') out.push(...blocksFrom(node.childNodes, context))
    }
  }
  flushLoose()
  return out
}

export const htmlToLexical = (
  html: string,
  uploads: PressUploadLookup = new Map()
): ImportedHtml => {
  const context: Context = {
    uploads,
    unsupported: new Set(),
    headingIds: new Set(),
    footnoteIds: [],
  }
  const value = rootValue(blocksFrom(parseFragment(html).childNodes, context))
  return { value, unsupported: [...context.unsupported].sort() }
}

export const collectHtmlImageSources = (html: string): string[] => {
  const sources = new Set<string>()
  const visit = (nodes: readonly ChildNode[]) => {
    for (const node of nodes) {
      if (!isElement(node)) continue
      if (node.tagName === 'img') {
        const src = attr(node, 'src')
        if (src) sources.add(src)
      }
      visit(node.childNodes)
    }
  }
  visit(parseFragment(html).childNodes)
  return [...sources]
}
