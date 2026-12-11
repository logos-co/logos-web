import type { CaseStudiesIndexCopySection } from '@repo/content/schemas'

import type { CopyRenderer } from './copy'
import { CtaLabel, PageLink } from './page-link'

interface ClosingProps {
  copy: CaseStudiesIndexCopySection['closing']
  t: CopyRenderer
}

export function Closing({ copy, t }: ClosingProps) {
  return (
    <section className="csi-section csi-closing" data-header-tone="dark">
      <h2 className="csi-closing-title">{t('closing.title', copy.title)}</h2>
      <div className="csi-closing-ctas">
        <PageLink href={copy.cta.href} className="csi-cta">
          <CtaLabel label={copy.cta.label} />
        </PageLink>
        <PageLink
          href={copy.secondaryCta.href}
          className="csi-cta csi-cta-outline"
        >
          <CtaLabel label={copy.secondaryCta.label} />
        </PageLink>
      </div>
    </section>
  )
}
