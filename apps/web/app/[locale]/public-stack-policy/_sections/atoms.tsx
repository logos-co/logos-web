import { Fragment } from 'react'
import type { PublicStackPolicySectionId } from '@repo/content/schemas'

import { Button, ButtonArrowIcon } from '@/components/ui'

/**
 * Renders copy whose `\n` marks the Figma desktop line breaks. The breaks
 * apply from 1440px up; narrower screens reflow the same words.
 */
export function Lines({ children }: { children: string }) {
  const lines = children.split('\n')
  return lines.map((line, index) => (
    <Fragment key={index}>
      <span className="psp-line">{line}</span>
      {index < lines.length - 1 && (
        <>
          {' '}
          <br className="psp-break" />
        </>
      )}
    </Fragment>
  ))
}

export function SectionHeading({
  id,
  children,
}: {
  id: string
  children: string
}) {
  return (
    <h2 id={id} className="psp-heading">
      {children}
    </h2>
  )
}

export function sectionHeadingId(id: PublicStackPolicySectionId): string {
  return `${id}-heading`
}

export function ArrowCta({ label, href }: { label: string; href?: string }) {
  if (!href) {
    return (
      <span className="psp-cta inline-flex items-center gap-1.5 text-brand-dark-green">
        <span className="font-mono text-xs leading-[1.35] font-semibold whitespace-nowrap uppercase">
          {label}
        </span>
        <ButtonArrowIcon />
      </span>
    )
  }
  return (
    <Button variant="tertiary" href={href} className="psp-cta cursor-pointer">
      {label}
    </Button>
  )
}
