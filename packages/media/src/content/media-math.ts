import { rehype } from 'rehype'
import katex from 'katex'

import type { MediaHtmlTree } from './media-html-anchors'

type HtmlNode = MediaHtmlTree['children'][number]
type HtmlElement = Extract<HtmlNode, { type: 'element' }>
type HtmlChild = HtmlElement['children'][number]

const parser = rehype().data('settings', { fragment: true })
const delimiters = /\\\(([\s\S]+?)\\\)|\\\[([\s\S]+?)\\\]/g
const MAX_TEX_CHARS = 2_000

function renderFormula(
  source: string,
  displayMode: boolean
): HtmlChild[] | null {
  if (source.length > MAX_TEX_CHARS) return null
  try {
    const html = katex.renderToString(source, {
      displayMode,
      output: 'htmlAndMathml',
      trust: false,
      strict: 'ignore',
      throwOnError: false,
      maxExpand: 1000,
      maxSize: 10,
    })
    return parser
      .parse(html)
      .children.filter((child): child is HtmlChild => child.type !== 'doctype')
  } catch {
    return null
  }
}

function text(node: HtmlChild): string {
  if (node.type === 'text') return node.value
  return node.type === 'element' ? node.children.map(text).join('') : ''
}

function annotation(node: HtmlChild): string | undefined {
  if (node.type !== 'element') return undefined
  if (
    node.tagName === 'annotation' &&
    node.properties.encoding === 'application/x-tex'
  ) {
    return text(node)
  }
  return node.children.map(annotation).find((value) => value !== undefined)
}

function recover(node: HtmlChild): HtmlChild[] {
  if (node.type !== 'element' || ['pre', 'code'].includes(node.tagName))
    return [node]
  const classes = node.properties.className
  if (
    Array.isArray(classes) &&
    (classes.includes('katex-display') || classes.includes('katex'))
  ) {
    const source = annotation(node)
    if (source !== undefined) {
      const display = classes.includes('katex-display')
      return [
        {
          type: 'text',
          value: display ? `\\[${source}\\]` : `\\(${source}\\)`,
        },
      ]
    }
  }
  return [{ ...node, children: node.children.flatMap(recover) }]
}

function render(node: HtmlChild): HtmlChild[] {
  if (node.type === 'text') {
    const nodes: HtmlChild[] = []
    let offset = 0
    for (const match of node.value.matchAll(delimiters)) {
      if (match.index > offset) {
        nodes.push({
          type: 'text',
          value: node.value.slice(offset, match.index),
        })
      }
      const source = match[1] ?? match[2]!
      const rendered = renderFormula(source, match[2] !== undefined)
      nodes.push(...(rendered ?? [{ type: 'text', value: match[0] }]))
      offset = match.index + match[0].length
    }
    if (offset === 0) return [node]
    if (offset < node.value.length)
      nodes.push({ type: 'text', value: node.value.slice(offset) })
    return nodes
  }
  if (node.type !== 'element' || ['pre', 'code'].includes(node.tagName))
    return [node]
  return [{ ...node, children: node.children.flatMap(render) }]
}

/** Restore source notation before sanitising a previously prepared snapshot. */
export function rehypeRecoverMediaMath() {
  return (tree: MediaHtmlTree): MediaHtmlTree => ({
    ...tree,
    children: tree.children.flatMap<HtmlNode>((node) =>
      node.type === 'doctype' ? [node] : recover(node)
    ),
  })
}

export function rehypeMediaMath() {
  return (tree: MediaHtmlTree): MediaHtmlTree => ({
    ...tree,
    children: tree.children.flatMap<HtmlNode>((node) =>
      node.type === 'doctype' ? [node] : render(node)
    ),
  })
}
