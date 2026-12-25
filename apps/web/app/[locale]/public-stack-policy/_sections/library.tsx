import type { PublicStackPolicyCopySection } from '@repo/content/schemas'

import { MediaLink } from '@/app/[locale]/media/_sections/blog-atoms'

import { SectionHeading, sectionHeadingId } from './atoms'

export function Library({
  copy,
}: {
  copy: PublicStackPolicyCopySection['library']
}) {
  const headingId = sectionHeadingId('library')
  return (
    <section
      id="library"
      aria-labelledby={headingId}
      className="psp-section psp-library"
    >
      <SectionHeading id={headingId}>{copy.heading}</SectionHeading>
      <dl className="psp-library-rows">
        {copy.rows.map((row) => (
          <div key={row.label} className="psp-library-row">
            <dt className="psp-eyebrow">{row.label}</dt>
            <dd className="psp-body-l">
              {row.href ? (
                <MediaLink
                  href={row.href}
                  className="psp-library-link cursor-pointer"
                >
                  {row.value}
                </MediaLink>
              ) : (
                row.value
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
