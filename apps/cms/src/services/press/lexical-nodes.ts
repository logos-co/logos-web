import { randomBytes } from 'node:crypto'

import { PRESS_BLOCKS, PRESS_CODE_LANGUAGES } from './constants'

export { PRESS_BLOCKS, PRESS_CODE_LANGUAGES }

export interface LexicalNode {
  type: string
  version: number
  children?: LexicalNode[]
  [key: string]: unknown
}

export interface LexicalValue {
  root: LexicalNode
}

export const TEXT_FORMAT = {
  bold: 1,
  italic: 2,
  strikethrough: 4,
  underline: 8,
  code: 16,
  subscript: 32,
  superscript: 64,
} as const

export type TextFormatName = keyof typeof TEXT_FORMAT

export const HEADER_STATE = { none: 0, row: 1, column: 2 } as const

export const createNodeId = (): string => randomBytes(12).toString('hex')

const element = (
  type: string,
  children: LexicalNode[],
  extra: Record<string, unknown> = {}
): LexicalNode => ({
  type,
  version: 1,
  children,
  direction: 'ltr',
  format: '',
  indent: 0,
  ...extra,
})

export const textNode = (text: string, format = 0): LexicalNode => ({
  type: 'text',
  version: 1,
  text,
  format,
  detail: 0,
  mode: 'normal',
  style: '',
})

export const lineBreakNode = (): LexicalNode => ({
  type: 'linebreak',
  version: 1,
})

export const paragraphNode = (
  children: LexicalNode[],
  indent = 0
): LexicalNode =>
  element('paragraph', children, { indent, textFormat: 0, textStyle: '' })

export const headingNode = (
  tag: string,
  children: LexicalNode[],
  indent = 0
): LexicalNode => element('heading', children, { tag, indent })

export const quoteNode = (children: LexicalNode[]): LexicalNode =>
  element('quote', children)

export const listNode = (
  ordered: boolean,
  children: LexicalNode[],
  start = 1
): LexicalNode =>
  element('list', children, {
    listType: ordered ? 'number' : 'bullet',
    start,
    tag: ordered ? 'ol' : 'ul',
  })

export const listItemNode = (
  children: LexicalNode[],
  value: number
): LexicalNode => element('listitem', children, { value })

export const linkNode = (
  url: string,
  newTab: boolean,
  children: LexicalNode[]
): LexicalNode =>
  element('link', children, {
    version: 3,
    id: createNodeId(),
    fields: { url, newTab, linkType: 'custom' },
  })

export const horizontalRuleNode = (): LexicalNode => ({
  type: 'horizontalrule',
  version: 1,
})

export const uploadNode = (
  value: string | number,
  alt: string
): LexicalNode => ({
  type: 'upload',
  version: 3,
  format: '',
  id: createNodeId(),
  relationTo: 'media',
  value,
  fields: { alt },
})

export const blockNode = (
  blockType: string,
  fields: Record<string, unknown>
): LexicalNode => ({
  type: 'block',
  version: 2,
  format: '',
  fields: { id: createNodeId(), blockName: '', blockType, ...fields },
})

export const inlineBlockNode = (
  blockType: string,
  fields: Record<string, unknown>
): LexicalNode => ({
  type: 'inlineBlock',
  version: 1,
  fields: { id: createNodeId(), blockName: '', blockType, ...fields },
})

export const tableNode = (rows: LexicalNode[]): LexicalNode =>
  element('table', rows, { direction: null })

export const tableRowNode = (cells: LexicalNode[]): LexicalNode =>
  element('tablerow', cells, { direction: null })

export const tableCellNode = (
  children: LexicalNode[],
  headerState: number,
  colSpan: number,
  rowSpan: number
): LexicalNode =>
  element('tablecell', children, {
    direction: null,
    headerState,
    colSpan,
    rowSpan,
    backgroundColor: null,
  })

export const rootValue = (children: LexicalNode[]): LexicalValue => ({
  root: element('root', children),
})

export const isLexicalValue = (value: unknown): value is LexicalValue =>
  typeof value === 'object' &&
  value !== null &&
  'root' in value &&
  typeof (value as { root: unknown }).root === 'object' &&
  (value as { root: unknown }).root !== null

export const fieldsOf = (node: LexicalNode): Record<string, unknown> =>
  typeof node.fields === 'object' && node.fields !== null
    ? (node.fields as Record<string, unknown>)
    : {}

export const walkNodes = (
  node: LexicalNode,
  visit: (node: LexicalNode) => void
): void => {
  visit(node)
  for (const child of node.children ?? []) walkNodes(child, visit)
  if (node.type === 'inlineBlock') {
    const note = fieldsOf(node).note
    if (isLexicalValue(note)) walkNodes(note.root, visit)
  }
}
