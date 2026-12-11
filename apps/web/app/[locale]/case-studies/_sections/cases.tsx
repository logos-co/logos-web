import Image from 'next/image'
import type { CaseStudiesIndexCopySection } from '@repo/content/schemas'

import type { CopyRenderer } from './copy'
import { CtaLabel, PageLink } from './page-link'

type CaseBox = CaseStudiesIndexCopySection['cases'][number]

interface CasesProps {
  intro: CaseStudiesIndexCopySection['intro']
  cases: CaseStudiesIndexCopySection['cases']
  t: CopyRenderer
}

/** The mobile frame crops its own still, so the picture swaps at the tablet width. */
function CaseMedia({ item }: { item: CaseBox }) {
  return (
    <picture className="csi-case-media">
      <source media="(width < 768px)" srcSet={item.mobileImage.src} />
      <Image
        src={item.image.src}
        alt={item.image.alt}
        fill
        sizes="(min-width: 1280px) 25vw, 50vw"
      />
    </picture>
  )
}

export function Cases({ intro, cases, t }: CasesProps) {
  return (
    <section className="csi-section csi-intro">
      <h2 className="csi-intro-title">
        <span className="csi-intro-muted">
          {t('intro.titleMuted', intro.titleMuted)}
        </span>
        <span>{t('intro.title', intro.title)}</span>
      </h2>
      <p className="csi-intro-lead">{t('intro.lead', intro.lead)}</p>
      <div className="csi-cases">
        {cases.map((item, index) => (
          <PageLink
            key={item.name}
            href={item.action.href}
            className="csi-case"
          >
            <CaseMedia item={item} />
            <div className="csi-case-head">
              <div className="csi-case-heading">
                <h3 className="csi-case-name">{item.name}</h3>
                <p className="csi-case-tagline">{item.tagline}</p>
              </div>
              <p className="csi-case-body">
                {t(`cases.${index}.body`, item.body)}
              </p>
            </div>
            <p className="csi-case-stat">{item.stat}</p>
            <p className="csi-case-caption">
              {t(`cases.${index}.caption`, item.caption)}
            </p>
            <span className="csi-case-action">
              <CtaLabel label={item.action.label} />
            </span>
          </PageLink>
        ))}
      </div>
    </section>
  )
}
