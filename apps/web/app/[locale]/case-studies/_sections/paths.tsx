import type { CaseStudiesIndexCopySection } from '@repo/content/schemas'

import { isBasecampInstallCta } from '@/lib/basecamp-release-links'

import type { CopyRenderer } from './copy'
import { InstallCta } from './install-cta'
import { CtaLabel, PageLink } from './page-link'

interface PathsProps {
  copy: CaseStudiesIndexCopySection['paths']
  t: CopyRenderer
}

export function Paths({ copy, t }: PathsProps) {
  return (
    <section className="csi-section csi-paths">
      {copy.map((path, index) => (
        <div key={path.title} className="csi-path">
          <h2 className="csi-path-title">{path.title}</h2>
          <p className="csi-path-body">{t(`paths.${index}.body`, path.body)}</p>
          {isBasecampInstallCta(path.cta) ? (
            <InstallCta cta={path.cta} />
          ) : (
            <PageLink href={path.cta.href} className="csi-cta csi-cta-dark">
              <CtaLabel label={path.cta.label} />
            </PageLink>
          )}
        </div>
      ))}
    </section>
  )
}
