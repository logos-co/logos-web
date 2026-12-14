import Image from 'next/image'
import type { CaseStudiesIndexCopySection } from '@repo/content/schemas'

import type { CopyRenderer } from './copy'
import { CtaLabel, PageLink } from './page-link'

interface HeroProps {
  copy: CaseStudiesIndexCopySection['hero']
  t: CopyRenderer
}

export function Hero({ copy, t }: HeroProps) {
  return (
    <section className="csi-section csi-hero" data-header-tone="dark">
      <div className="csi-media csi-hero-media">
        <Image
          src={copy.image.src}
          alt={copy.image.alt}
          fill
          priority
          sizes="100vw"
        />
      </div>
      <h1 className="csi-hero-title">{t('hero.title', copy.title)}</h1>
      <div className="csi-hero-side">
        <p className="csi-hero-body">{t('hero.body', copy.body)}</p>
        <PageLink href={copy.cta.href} className="csi-cta">
          <CtaLabel label={copy.cta.label} />
        </PageLink>
      </div>
    </section>
  )
}
