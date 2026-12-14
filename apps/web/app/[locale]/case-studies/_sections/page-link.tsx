import type { ComponentProps, ReactNode } from 'react'

import { MonoArrowIcon } from '@acid-info/logos-ui'

import { Link } from '@/i18n/navigation'

const isExternalHref = (href: string) => /^https?:\/\//.test(href)

type PageLinkProps = Omit<ComponentProps<'a'>, 'href'> & {
  href: string
  children: ReactNode
}

/** Locale-aware link for routes; external URLs open in a new tab. */
export function PageLink({ href, children, ...props }: PageLinkProps) {
  if (isExternalHref(href)) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" {...props}>
        {children}
      </a>
    )
  }

  return (
    <Link href={href} {...props}>
      {children}
    </Link>
  )
}

/** Mono CTA label and arrow; the arrow nudges on hover. */
export function CtaLabel({ label }: { label: string }) {
  return (
    <>
      {label}
      <MonoArrowIcon className="csi-arrow" />
    </>
  )
}
