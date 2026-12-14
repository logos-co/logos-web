import type { CaseStudiesIndexCopySection } from '@repo/content/schemas'

type LineBreaks = CaseStudiesIndexCopySection['lineBreaks']

const withoutWhitespace = (value: string) => value.replace(/\s/g, '')

function matching(copy: string, lines?: string) {
  return lines && withoutWhitespace(lines) === withoutWhitespace(copy)
    ? lines
    : undefined
}

/**
 * Renders copy that wraps naturally, plus the Figma line breaks for the
 * desktop and mobile reference widths. CSS swaps them in only where the
 * layout scales in step with the Figma frame.
 */
export function createCopy(lineBreaks: LineBreaks) {
  return function copy(path: string, text: string) {
    const desktop = matching(text, lineBreaks?.desktop?.[path])
    const mobile = matching(text, lineBreaks?.mobile?.[path])

    if (!desktop && !mobile) return text

    return (
      <>
        <span
          className="csi-copy"
          data-desktop={desktop ? '' : undefined}
          data-mobile={mobile ? '' : undefined}
        >
          {text}
        </span>
        {desktop && <span className="csi-copy-desktop">{desktop}</span>}
        {mobile && <span className="csi-copy-mobile">{mobile}</span>}
      </>
    )
  }
}

export type CopyRenderer = ReturnType<typeof createCopy>
