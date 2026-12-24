import { stripBlogHtml } from '@repo/media/content'

/**
 * Block starts that are not prose: headings, lists, quotes, tables, HTML,
 * fences, images, and the `---` or `***` of a rule or front matter.
 */
const NON_PROSE_BLOCK = /^(#|[-*+] |\d+[.)] |>|\||<|```|!\[|-{3,}|\*{3,})/
/** A line that is only emphasis, such as a `*Foundations · 08*` byline. */
const EMPHASIS_ONLY_BLOCK = /^([*_]{1,2})[^*_]+\1$/

const plainMarkdown = (block: string): string =>
  block
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*`]/g, '')
    // Underscores mark emphasis only at the edge of a word; inside one they
    // are part of a name such as snake_case.
    .replace(/(^|[\s(])_+|_+(?=$|[\s).,;:!?])/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()

/** The first paragraph of running text in a Markdown document, as plain text. */
export function firstMarkdownParagraph(markdown: string): string | null {
  const block = markdown
    .split(/\n\s*\n/)
    .map((part) => part.trim())
    .find(
      (part) =>
        part !== '' &&
        !NON_PROSE_BLOCK.test(part) &&
        !EMPHASIS_ONLY_BLOCK.test(part)
    )

  return block ? plainMarkdown(block) : null
}

/** The text of the first non-empty `<p>` in an HTML fragment. */
export function firstHtmlParagraph(
  html: string | null | undefined
): string | null {
  if (!html) return null

  for (const [, inner] of html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)) {
    // Inline tags sit inside words and before punctuation, so they are removed
    // outright rather than turned into the space stripBlogHtml would leave.
    // stripBlogHtml trims before it decodes entities, so a paragraph holding
    // only `&nbsp;` comes back as a lone space.
    const text = stripBlogHtml(
      (inner ?? '').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]*>/g, '')
    ).trim()
    if (text) return text
  }
  return null
}

/**
 * The first candidate with visible text, trimmed. A CMS field that holds only
 * whitespace, a decoded `&nbsp;` included, counts as empty.
 */
export function firstText(
  ...candidates: ReadonlyArray<string | null | undefined>
): string | null {
  for (const candidate of candidates) {
    const text = candidate?.trim()
    if (text) return text
  }
  return null
}
